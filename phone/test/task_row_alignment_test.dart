import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';
import 'package:sticky_todo/widgets/task_grip.dart';
import 'package:sticky_todo/widgets/task_tile.dart' show backSwipeClearance;

void main() {
  for (final scale in [1.0, 1.3]) {
    testWidgets('step grips indent with their checkboxes at ${scale}x text', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      tester.platformDispatcher.textScaleFactorTestValue = scale;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final store = StickyStore(
        persistence: MemoryPersistence(),
        credentials: MemoryCredentials(),
      );
      await store.initialize();
      final parent = store.addTask('Turn the research into a story');
      store.addTask('Sketch the opening argument', parentId: parent.id);
      store.addTask('Choose the figures', parentId: parent.id);
      store.addTask('Reply to Mei');
      await tester.pumpWidget(StickyApp(store: store));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Show task actions and steps').first);
      await tester.pumpAndSettle();

      // Order: the parent, its two steps, then the second task.
      final grips = find.byType(TaskGrip);
      final boxes = find.byTooltip('Complete task');
      expect(grips, findsNWidgets(4));
      double gripX(int i) => tester.getTopLeft(grips.at(i)).dx;
      double boxX(int i) => tester.getTopLeft(boxes.at(i)).dx;
      // A top-level grip starts clear of Android's back swipe at the
      // screen's left edge.
      expect(gripX(0), greaterThanOrEqualTo(backSwipeClearance));
      // Tasks share one grip column; steps move theirs one level right.
      expect(gripX(3), gripX(0));
      expect(gripX(1), gripX(0) + 20);
      expect(gripX(2), gripX(1));
      // The grip-to-checkbox gap is the same at both levels.
      for (var i = 0; i < 4; i++) {
        expect(boxX(i) - gripX(i), boxX(0) - gripX(0), reason: 'row $i');
      }

      // Every grip, checkbox and chevron centres on its title's first line.
      for (final title in [
        'Turn the research into a story',
        'Sketch the opening argument',
        'Reply to Mei',
      ]) {
        final text = find.text(title);
        final line =
            tester.getTopLeft(text).dy +
            MediaQuery.textScalerOf(tester.element(text))
                    .scale(title == 'Sketch the opening argument' ? 15 : 16) *
                1.4 /
                2;
        final row = find.ancestor(of: text, matching: find.byType(Row)).first;
        double centre(Finder finder) => tester
            .getCenter(find.descendant(of: row, matching: finder).first)
            .dy;
        expect(
          centre(find.byType(TaskGrip)),
          moreOrLessEquals(line, epsilon: .5),
        );
        expect(
          centre(find.byTooltip('Complete task')),
          moreOrLessEquals(line, epsilon: .5),
        );
        expect(
          centre(find.byIcon(Icons.chevron_right_rounded)),
          moreOrLessEquals(line, epsilon: .5),
        );
      }

      // Steps still indent their checkboxes past the parent's.
      final parentBox = tester.getTopLeft(
        find.byTooltip('Complete task').at(0),
      );
      final stepBox = tester.getTopLeft(find.byTooltip('Complete task').at(1));
      expect(stepBox.dx - parentBox.dx, 20);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });
  }

  testWidgets('every nested level moves the grip and checkbox together', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 1200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    final parent = store.addTask('Plan the launch');
    final step = store.addTask('Write the notes', parentId: parent.id);
    store.addTask('Second step', parentId: parent.id);
    final outline = store.addTask('Draft the outline', parentId: step.id);
    store.addTask('Check the figures', parentId: step.id);
    // An only child still has a grip: it can be dragged to another group.
    final sources = store.addTask('Find sources', parentId: outline.id);
    store.addTask('Read the paper', parentId: sources.id);
    store.addTask('Take notes', parentId: sources.id);
    await tester.pumpWidget(StickyApp(store: store));
    await tester.pumpAndSettle();

    Finder row(String title) =>
        find.ancestor(of: find.text(title), matching: find.byType(Row)).first;
    for (final title in [
      'Plan the launch',
      'Write the notes',
      'Draft the outline',
      'Find sources',
    ]) {
      await tester.tap(
        find.descendant(
          of: row(title),
          matching: find.byTooltip('Show task actions and steps'),
        ),
      );
      await tester.pumpAndSettle();
    }

    Offset grip(String title) => tester.getTopLeft(
      find.descendant(of: row(title), matching: find.byType(TaskGrip)),
    );
    Offset box(String title) => tester.getTopLeft(
      find.descendant(
        of: row(title),
        matching: find.byTooltip('Complete task'),
      ),
    );
    // Each level is 20 px further right and keeps the task row's
    // grip-to-checkbox gap.
    final gripped = {
      'Plan the launch': 0,
      'Write the notes': 1,
      'Draft the outline': 2,
      'Find sources': 3,
      'Read the paper': 4,
    };
    final gap = box('Plan the launch').dx - grip('Plan the launch').dx;
    for (final MapEntry(key: title, value: level) in gripped.entries) {
      expect(
        grip(title).dx,
        grip('Plan the launch').dx + 20 * level,
        reason: title,
      );
      expect(box(title).dx - grip(title).dx, gap, reason: title);
    }
    expect(box('Find sources').dx, box('Draft the outline').dx + 20);
    expect(box('Read the paper').dx, box('Find sources').dx + 20);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });
}
