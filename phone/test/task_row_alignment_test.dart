import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';
import 'package:sticky_todo/widgets/task_grip.dart';

void main() {
  for (final scale in [1.0, 1.3]) {
    testWidgets('step grips share the task grip column at ${scale}x text', (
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

      final grips = find.byType(TaskGrip);
      expect(grips, findsNWidgets(4));
      final columns = [
        for (var i = 0; i < 4; i++) tester.getTopLeft(grips.at(i)).dx,
      ];
      expect(columns.toSet(), hasLength(1), reason: '$columns');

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
      expect(stepBox.dx - parentBox.dx, 12);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });
  }
}
