import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/services/files.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

Future<StickyStore> notebook() async {
  final store = StickyStore(
    persistence: MemoryPersistence(),
    credentials: MemoryCredentials(),
  );
  await store.initialize();
  return store;
}

List<String> texts(List<Task> list) => [for (final t in list) t.text];

void main() {
  test('indent, nest and outdent keep every step and refuse cycles', () async {
    final store = await notebook();
    final day = store.selectedDate;
    final a = store.addTask('A');
    final a1 = store.addTask('A1', parentId: a.id);
    store.addTask('A1x', parentId: a1.id);
    final b = store.addTask('B');
    final c = store.addTask('C');

    store.indentTask(day, b.id);
    expect(texts(store.tasksFor(day)), ['A', 'C']);
    expect(texts(store.findTask(day, a.id)!.subtasks), ['A1', 'B']);

    // A parent cannot move into its own steps, nor into its current parent.
    expect(store.canNest(day, a.id, a1.id), isFalse);
    expect(store.canNest(day, a1.id, a.id), isFalse);
    expect(() => store.nestTask(day, a.id, a1.id), throwsStateError);

    // Moving a parent carries its steps.
    store.nestTask(day, a1.id, c.id);
    expect(texts(store.findTask(day, c.id)!.subtasks), ['A1']);
    expect(texts(store.findTask(day, a1.id)!.subtasks), ['A1x']);

    store.outdentTask(day, a1.id);
    expect(texts(store.tasksFor(day)), ['A', 'C', 'A1']);
    expect(texts(store.findTask(day, a1.id)!.subtasks), ['A1x']);
    expect(store.canOutdent(day, a1.id), isFalse);
    store.outdentTask(day, a1.id);
    expect(texts(store.tasksFor(day)), ['A', 'C', 'A1']);
    store.dispose();
  });

  test('depth stays within the sync limit', () async {
    final store = await notebook();
    final day = store.selectedDate;
    var parent = store.addTask('Root');
    for (var depth = 1; depth <= maxStepDepth; depth++) {
      parent = store.addTask('Step $depth', parentId: parent.id);
    }
    final other = store.addTask('Other');
    store.addTask('Child', parentId: other.id);
    // Other (height 1) under the deepest step would exceed 12 levels.
    expect(store.canNest(day, other.id, parent.id), isFalse);
    store.dispose();
  });

  test('undo restores a move and never discards later edits', () async {
    final store = await notebook();
    final day = store.selectedDate;
    final a = store.addTask('A');
    final b = store.addTask('B');
    store.indentTask(day, b.id);
    expect(store.undoLabel, isNotNull);
    store.undo();
    expect(texts(store.tasksFor(day)), ['A', 'B']);

    store.indentTask(day, b.id);
    store.addTask('Written after the move');
    store.undo();
    expect(texts(store.tasksFor(day)), ['A', 'Written after the move']);
    expect(texts(store.findTask(day, a.id)!.subtasks), ['B']);
    store.dispose();
  });

  test(
    'outdenting keeps the project the step had through its parent',
    () async {
      final store = await notebook();
      final day = store.selectedDate;
      final goal = GoalItem(text: 'Paper');
      store.goals.targets.add(goal);
      final parent = store.addTask('Draft')..goalId = goal.id;
      final step = store.addTask('Figures', parentId: parent.id);
      store.outdentTask(day, step.id);
      expect(store.goalIdForTask(store.findTask(day, step.id)!), goal.id);
      store.dispose();
    },
  );

  test('checklist copy reads back with structure and status', () {
    final tree = [
      Task(
        text: 'Call the venue',
        status: TaskStatus.partial,
        subtasks: [
          Task(text: 'Confirm date', status: TaskStatus.done),
          Task(
            text: 'Projector',
            subtasks: [Task(text: 'HDMI', status: TaskStatus.stopped)],
          ),
        ],
      ),
    ];
    final markdown = formatChecklist(tree);
    expect(
      markdown,
      '- [~] Call the venue\n  - [x] Confirm date\n  - [ ] Projector\n'
      '    - [-] HDMI',
    );
    final parsed = parseMarkdownTasks(markdown);
    expect(parsed.single.status, TaskStatus.partial);
    expect(texts(parsed.single.subtasks), ['Confirm date', 'Projector']);
    expect(
      parsed.single.subtasks[1].subtasks.single.status,
      TaskStatus.stopped,
    );
  });

  testWidgets('a sideways drag nests a task under the one above', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final store = await notebook();
    final day = store.selectedDate;
    final a = store.addTask('Call the venue');
    store.addTask('Ask about the projector');
    await tester.pumpWidget(StickyApp(store: store));
    await tester.pumpAndSettle();
    await tester.drag(
      find.text('Ask about the projector'),
      const Offset(90, 0),
    );
    await tester.pumpAndSettle();
    expect(texts(store.tasksFor(day)), ['Call the venue']);
    expect(texts(store.findTask(day, a.id)!.subtasks), [
      'Ask about the projector',
    ]);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });
}
