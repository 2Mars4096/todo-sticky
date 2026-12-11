import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

void main() {
  // Common Android widths, a small phone, and large text.
  for (final (width, scale) in [
    (320.0, 1.0),
    (360.0, 1.0),
    (384.0, 1.3),
    (412.0, 1.0),
  ]) {
    testWidgets(
      'task actions stay on one line at $width wide, ${scale}x text',
      (tester) async {
        tester.view.physicalSize = Size(width, 844);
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
        store.addTask('Choose the figures', parentId: parent.id);
        await tester.pumpWidget(StickyApp(store: store));
        await tester.pumpAndSettle();
        await tester.tap(find.byTooltip('Show task actions and steps').first);
        await tester.pumpAndSettle();

        final more = tester.getRect(find.byTooltip('More task actions'));
        for (final tip in [
          'Focus on task',
          'Add a step',
          'Suggest steps with AI',
          'Move task · due date stays unchanged',
          'Edit task',
        ]) {
          final rect = tester.getRect(find.byTooltip(tip).first);
          expect(
            rect.center.dy,
            moreOrLessEquals(more.center.dy, epsilon: .5),
            reason: tip,
          );
          expect(rect.width, greaterThanOrEqualTo(39.5), reason: tip);
        }
        expect(more.right, lessThanOrEqualTo(width));
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox());
        store.dispose();
      },
    );
  }
}
