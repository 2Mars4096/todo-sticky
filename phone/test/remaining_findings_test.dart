import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/services/cloud_sync.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

Future<StickyStore> notebook([StickyStore? store]) async {
  final value =
      store ??
      StickyStore(
        persistence: MemoryPersistence(),
        credentials: MemoryCredentials(),
      );
  await value.initialize();
  return value;
}

class CountingStore extends StickyStore {
  CountingStore()
    : super(persistence: MemoryPersistence(), credentials: MemoryCredentials());
  int fingerprints = 0;
  @override
  String get syncFingerprint {
    fingerprints++;
    return super.syncFingerprint;
  }
}

Future<void> phone(WidgetTester tester, StickyStore store) async {
  tester.view.physicalSize = const Size(360, 740);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(StickyApp(store: store));
  await tester.pumpAndSettle();
}

void main() {
  test(
    'deleting a goal or routine acts at once and Undo restores its place',
    () async {
      final store = await notebook();
      store.goals.targets.addAll([
        GoalItem(id: 'a', text: 'First'),
        GoalItem(id: 'b', text: 'Second'),
        GoalItem(id: 'c', text: 'Third'),
      ]);
      store.goals.recurring.add(GoalItem(id: 'r', text: 'Stretch'));
      store.deleteGoal('b');
      expect(store.goals.targets.map((g) => g.id), ['a', 'c']);
      expect(store.undoLabel, 'Goal deleted');
      store.undo();
      expect(store.goals.targets.map((g) => g.id), ['a', 'b', 'c']);
      store.deleteGoal('r', routine: true);
      expect(store.goals.recurring, isEmpty);
      expect(store.undoLabel, 'Routine deleted');
      store.undo();
      expect(store.goals.recurring.single.text, 'Stretch');
      store.dispose();
    },
  );

  test('removing a goal step keeps its tasks, and Undo relinks them', () async {
    final store = await notebook();
    final goal = GoalItem(
      id: 'goal',
      text: 'Launch',
      plan: [
        GoalPlanStep(id: 's1', text: 'Plan'),
        GoalPlanStep(id: 's2', text: 'Ship'),
      ],
    );
    store.goals.targets.add(goal);
    final task = store.addTask('Ship')
      ..goalId = 'goal'
      ..goalStepId = 's2';
    store.removeGoalStep('goal', 's2');
    expect(goal.plan.map((s) => s.id), ['s1']);
    expect(task.goalStepId, isNull);
    expect(task.goalId, 'goal');
    store.undo();
    expect(goal.plan.map((s) => s.id), ['s1', 's2']);
    expect(task.goalStepId, 's2');
    store.dispose();
  });

  test('discarding a focus session can be undone', () async {
    final store = await notebook();
    final task = store.addTask('Write');
    store.startFocus(task, 25);
    final session = store.focus.activeSession;
    store.cancelFocus();
    expect(store.focus.activeSession, isNull);
    expect(store.undoLabel, 'Session discarded');
    store.undo();
    expect(store.focus.activeSession, same(session));
    store.dispose();
  });

  test(
    'suggested steps are added with Undo, only to the unchanged task',
    () async {
      final store = await notebook();
      final task = store.addTask('Plan the trip');
      final date = store.selectedDate;
      final answer = Completer<List<String>>();
      final running = store.suggestSteps(
        date,
        task.id,
        (_, _) => answer.future,
      );
      expect(store.breakingDown(date, task.id), isTrue);
      answer.complete(['Book trains', 'Pack']);
      await running;
      expect(store.breakingDown(date, task.id), isFalse);
      expect(task.subtasks.map((s) => s.text), ['Book trains', 'Pack']);
      expect(store.undoLabel, 'Suggested steps added');
      store.undo();
      expect(task.subtasks, isEmpty);

      final late = Completer<List<String>>();
      final stale = store.suggestSteps(date, task.id, (_, _) => late.future);
      store.updateTask(date, task.id, text: 'Plan the whole trip');
      late.complete(['Book trains']);
      await stale;
      expect(task.subtasks, isEmpty);
      expect(store.breakdownErrors['$date/${task.id}'], isNotNull);
      store.dismissBreakdownError(date, task.id);
      expect(store.breakdownErrors, isEmpty);

      // A task deleted while its steps load gets none, and no error.
      final gone = store.addTask('Call the venue');
      final pending = Completer<List<String>>();
      final orphan = store.suggestSteps(
        date,
        gone.id,
        (_, _) => pending.future,
      );
      store.deleteTask(date, gone.id);
      pending.complete(['Ask about parking']);
      await orphan;
      expect(store.breakdownErrors, isEmpty);
      expect(store.breakingDown(date, gone.id), isFalse);
      store.dispose();
    },
  );

  test(
    'sync off or signed out never serializes the notebook on change',
    () async {
      final store = await notebook(CountingStore()) as CountingStore;
      final sync = CloudSyncController(
        store: store,
        transport: CloudTransport(
          client: MockClient((_) async => http.Response('{}', 404)),
        ),
        openBrowser: (_) async => true,
        pollInterval: Duration.zero,
      );
      await sync.initialize();
      store.fingerprints = 0;
      for (var i = 0; i < 5; i++) {
        store.addTask('Task $i');
      }
      expect(store.fingerprints, 0);
      sync.dispose();
      store.dispose();
    },
  );

  testWidgets('ticking a task with an outcome completes it at once', (
    tester,
  ) async {
    final store = await notebook();
    final task = store.addTask('Send the report')
      ..finish = FinishPromise(doneWhen: 'Report is with the board');
    await phone(tester, store);
    await tester.tap(find.byTooltip('Complete task').first);
    await tester.pumpAndSettle();
    expect(find.text('What happened?'), findsNothing);
    expect(task.status, TaskStatus.done);
    expect(find.text('Undo'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });

  testWidgets('a ticked row folds away when closed rows are hidden', (
    tester,
  ) async {
    final store = await notebook();
    store.preferences.showCompleted = false;
    store.addTask('Water the plants');
    await phone(tester, store);
    await tester.tap(find.byTooltip('Complete task').first);
    await tester.pump();
    // Still there for its ink strike, then gone.
    expect(find.text('Water the plants'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text('Water the plants'), findsNothing);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });

  testWidgets('switching tabs keeps the capture draft', (tester) async {
    final store = await notebook();
    await phone(tester, store);
    await tester.enterText(find.byType(TextField).first, 'Half a thought');
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Projects'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Tasks'));
    await tester.pumpAndSettle();
    expect(find.text('Half a thought'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });
}
