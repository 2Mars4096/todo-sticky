import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

import 'drag_helpers.dart';

Future<StickyStore> newStore() async {
  final store = StickyStore(
    persistence: MemoryPersistence(),
    credentials: MemoryCredentials(),
  );
  await store.initialize();
  return store;
}

List<String> titles(List<Task> tasks) => [for (final t in tasks) t.text];

void main() {
  group('dropPlace', () {
    test('levels below a row: after it, after an ancestor, or its first step', () async {
      final store = await newStore();
      final day = store.selectedDate;
      final a = store.addTask('A');
      final a1 = store.addTask('A1', parentId: a.id);
      final a2 = store.addTask('A2', parentId: a.id);
      final b = store.addTask('B');
      // Below A2 (level 1): level 2 = first step of A2, 1 = after A2, 0 = after A.
      expect(store.dropPlace(day, b.id, a2.id, level: 2), (
        parentId: a2.id,
        index: 0,
      ));
      // Under a folded task it goes after the steps already there.
      expect(store.dropPlace(day, b.id, a.id, level: 1, stepsShown: false), (
        parentId: a.id,
        index: 2,
      ));
      expect(store.dropPlace(day, b.id, a2.id, level: 1), (
        parentId: a.id,
        index: 2,
      ));
      expect(store.dropPlace(day, a1.id, a2.id, level: 0), (
        parentId: null,
        index: 1,
      ));
      // Above a row: only at that row's level.
      expect(store.dropPlace(day, b.id, a1.id, level: 1, above: true), (
        parentId: a.id,
        index: 0,
      ));
      expect(store.dropPlace(day, b.id, a1.id, level: 0, above: true), isNull);
      // Never into its own steps, and nothing for a drop that changes nothing.
      expect(store.dropPlace(day, a.id, a1.id, level: 2), isNull);
      expect(store.dropPlace(day, a1.id, a1.id, level: 1), isNull);
      expect(store.dropPlace(day, a1.id, a2.id, level: 1), (
        parentId: a.id,
        index: 2,
      ));
      expect(store.dropPlace(day, a2.id, a1.id, level: 1), isNull);
      // Over its own row: left moves it out, right nests it under the row above.
      expect(store.dropPlace(day, a2.id, a2.id, level: 0), (
        parentId: null,
        index: 1,
      ));
      expect(store.dropPlace(day, a2.id, a2.id, level: 2), (
        parentId: a1.id,
        index: 0,
      ));
      expect(store.dropPlace(day, a1.id, a1.id, level: 2), isNull);
      expect(store.dropPlace(day, b.id, b.id, level: 1), (
        parentId: a.id,
        index: 2,
      ));
      store.dispose();
    });

    test('refuses a drop that nests past the depth limit', () async {
      final store = await newStore();
      final day = store.selectedDate;
      var parent = store.addTask('Level 0');
      for (var i = 1; i <= maxStepDepth; i++) {
        parent = store.addTask('Level $i', parentId: parent.id);
      }
      final other = store.addTask('Other');
      store.addTask('Its step', parentId: other.id);
      // Other has one level of steps, so it fits one level above the deepest.
      expect(
        store.dropPlace(day, other.id, parent.id, level: maxStepDepth + 1),
        isNull,
      );
      expect(
        store.dropPlace(day, other.id, parent.id, level: maxStepDepth),
        isNull,
      );
      expect(
        store.dropPlace(day, other.id, parent.id, level: maxStepDepth - 1),
        isNotNull,
      );
      store.dispose();
    });

    test(
      'placeTask moves the steps with it and one undo restores the day',
      () async {
        final store = await newStore();
        final day = store.selectedDate;
        final a = store.addTask('A');
        final a1 = store.addTask('A1', parentId: a.id);
        store.addTask('A1a', parentId: a1.id);
        final b = store.addTask('B');
        store.placeTask(day, a1.id, parentId: b.id, index: 0);
        expect(titles(store.findTask(day, b.id)!.subtasks), ['A1']);
        expect(titles(store.findTask(day, a1.id)!.subtasks), ['A1a']);
        expect(store.findTask(day, a.id)!.subtasks, isEmpty);
        expect(store.undoLabel, 'Step moved');
        store.undo();
        expect(titles(store.findTask(day, a.id)!.subtasks), ['A1']);
        expect(store.findTask(day, b.id)!.subtasks, isEmpty);
        store.dispose();
      },
    );
  });

  group('dragging a grip', () {
    Future<StickyStore> open(WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 900);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final store = await newStore();
      final a = store.addTask('Plan the launch');
      store.addTask('Write the notes', parentId: a.id);
      store.addTask('Book the room', parentId: a.id);
      store.addTask('Call the venue');
      await tester.pumpWidget(StickyApp(store: store));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Show task actions and steps').first);
      await tester.pumpAndSettle();
      return store;
    }

    Finder gripOf(String title) => find.descendant(
      of: find.ancestor(of: find.text(title), matching: find.byType(Row)).first,
      matching: find.byTooltip('Drag to reorder'),
    );

    Task top(StickyStore store, int i) => store.tasksFor(store.selectedDate)[i];

    testWidgets('down into another task: a step becomes its step', (
      tester,
    ) async {
      final store = await open(tester);
      final grip = gripOf('Write the notes');
      final x = tester.getCenter(grip).dx;
      // Hovering shows where it will land.
      final from = tester.getCenter(grip);
      final gesture = await tester.startGesture(from);
      await tester.pump();
      final to = besideTitle(tester, 'Call the venue', x: x);
      for (var i = 1; i <= 12; i++) {
        await gesture.moveTo(Offset.lerp(from, to, i / 12)!);
        await tester.pump(const Duration(milliseconds: 16));
      }
      expect(find.text('Step of “Call the venue”'), findsOneWidget);
      expect(find.byKey(const ValueKey('tree-drop-line')), findsOneWidget);
      await gesture.up();
      await tester.pumpAndSettle();
      expect(titles(top(store, 0).subtasks), ['Book the room']);
      expect(titles(top(store, 1).subtasks), ['Write the notes']);
      // The receiving task opens to show its new step.
      expect(find.text('Write the notes'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });

    testWidgets('pressing and holding before moving still drags', (
      tester,
    ) async {
      final store = await open(tester);
      final grip = gripOf('Write the notes');
      final x = tester.getCenter(grip).dx;
      final from = tester.getCenter(grip);
      final gesture = await tester.startGesture(from);
      // Longer than a long press: the grip must not show a tooltip instead.
      await tester.pump(const Duration(milliseconds: 900));
      final to = besideTitle(tester, 'Call the venue', x: x);
      for (var i = 1; i <= 12; i++) {
        await gesture.moveTo(Offset.lerp(from, to, i / 12)!);
        await tester.pump(const Duration(milliseconds: 16));
      }
      expect(find.text('Step of “Call the venue”'), findsOneWidget);
      await gesture.up();
      await tester.pumpAndSettle();
      expect(titles(top(store, 1).subtasks), ['Write the notes']);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });

    testWidgets('left moves a step up to a task', (tester) async {
      final store = await open(tester);
      final grip = gripOf('Write the notes');
      final x = tester.getCenter(grip).dx;
      await dragGripTo(
        tester,
        grip,
        besideTitle(tester, 'Book the room', x: x - 24),
      );
      expect(titles(store.tasksFor(store.selectedDate)), [
        'Plan the launch',
        'Write the notes',
        'Call the venue',
      ]);
      expect(titles(top(store, 0).subtasks), ['Book the room']);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });

    testWidgets('sliding left over its own row moves a step out', (
      tester,
    ) async {
      final store = await open(tester);
      final grip = gripOf('Book the room');
      final from = tester.getCenter(grip);
      await dragGripTo(tester, grip, from + const Offset(-26, 4));
      expect(titles(store.tasksFor(store.selectedDate)), [
        'Plan the launch',
        'Book the room',
        'Call the venue',
      ]);
      expect(titles(top(store, 0).subtasks), ['Write the notes']);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });

    testWidgets('sliding right over its own row nests it under the row above', (
      tester,
    ) async {
      final store = await open(tester);
      final grip = gripOf('Call the venue');
      final from = tester.getCenter(grip);
      await dragGripTo(tester, grip, from + const Offset(26, 4));
      expect(titles(store.tasksFor(store.selectedDate)), ['Plan the launch']);
      expect(titles(top(store, 0).subtasks), [
        'Write the notes',
        'Book the room',
        'Call the venue',
      ]);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });

    testWidgets('right makes a task a step of the group above', (tester) async {
      final store = await open(tester);
      final grip = gripOf('Call the venue');
      final x = tester.getCenter(grip).dx;
      await dragGripTo(
        tester,
        grip,
        besideTitle(tester, 'Book the room', x: x + 24),
      );
      expect(titles(store.tasksFor(store.selectedDate)), ['Plan the launch']);
      expect(titles(top(store, 0).subtasks), [
        'Write the notes',
        'Book the room',
        'Call the venue',
      ]);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });

    testWidgets('a task cannot drop into its own steps', (tester) async {
      final store = await open(tester);
      final grip = gripOf('Plan the launch');
      final x = tester.getCenter(grip).dx;
      await dragGripTo(
        tester,
        grip,
        besideTitle(tester, 'Write the notes', x: x + 48),
      );
      expect(titles(store.tasksFor(store.selectedDate)), [
        'Plan the launch',
        'Call the venue',
      ]);
      expect(titles(top(store, 0).subtasks), [
        'Write the notes',
        'Book the room',
      ]);
      expect(store.undoLabel, isNull);
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    });
  });
}
