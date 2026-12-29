import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/models/project_overview.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

void main() {
  test(
    'separates plan steps, nested work, split dates and attributed focus',
    () {
      final a = GoalItem(
        text: 'First',
        plan: [GoalPlanStep(id: 'step', text: 'Write')],
      );
      final b = GoalItem(text: 'Second');
      final days = {
        '2026-12-28': [
          Task(
            id: 'step',
            text: 'Write',
            status: TaskStatus.done,
            subtasks: [
              Task(text: 'Draft'),
              Task(text: 'Other', goalId: b.id),
            ],
          ),
        ],
        '2026-12-29': [
          Task(id: 'second', text: 'Finish', goalId: a.id, goalStepId: 'step'),
          Task(text: 'Stopped', goalId: a.id, status: TaskStatus.stopped),
        ],
      };
      MissionRecord mission(String taskId, {String? goalId, int? focusedMs}) =>
          MissionRecord(
            id: taskId,
            taskId: taskId,
            taskText: 'Write',
            goalId: goalId,
            focusedMs: focusedMs,
            durationMinutes: 35,
            completedAt: 12345678,
            orbitIndex: 1,
            vehicleCode: 'SF-01',
            orbitLabel: 'Orbit',
          );
      final views = projectOverviews(
        [a, b],
        days,
        [mission('other', goalId: b.id, focusedMs: 123456), mission('step')],
      );
      final first = views[a.id]!;
      expect(first.tasks.length, 3);
      expect(first.completed, 1);
      expect(first.steps['step']!.done, isFalse);
      expect(first.next((_) => null)?.row.task.text, 'Finish');
      expect(first.focusedMs, 0);
      expect(views[b.id]!.tasks.single.task.text, 'Other');
      expect(views[b.id]!.focusedMs, 123456);
      expect(
        views[b.id]!.recent((_) => null).single.session!.focusedMs,
        123456,
      );
      expect(first.recent((_) => null).single.day, '2026-12-28');
      expect(first.recent((_) => null).single.done, isTrue);
    },
  );
  test('review beats unassigned work; account changes drop old status', () {
    final goal = GoalItem(text: 'First');
    final project = projectOverviews(
      [goal],
      {
        '2026-12-29': [Task(id: 'review', text: 'Review', goalId: goal.id)],
        '2026-12-28': [Task(id: 'write', text: 'Write', goalId: goal.id)],
      },
      [],
    )[goal.id]!;
    expect(
      project
          .next((id) => id == 'review' ? 'Awaiting review' : null)
          ?.row
          .task
          .id,
      'review',
    );
    expect(
      project.next((id) => id == 'review' ? 'In progress' : null)?.row.task.id,
      'write',
    );
    expect(project.next((_) => null)?.row.task.id, 'write');
    final activity = project.recent(
      (id) => id == 'review' ? 'Awaiting review' : 'Approved',
    );
    expect(activity.first.result, 'Awaiting review');
    expect(activity.last.result, 'Approved');
    expect(activity.last.done, isFalse);
    expect(project.recent((_) => null), isEmpty);
  });
  test('activity shows the newest five and uses a moved receipt only once', () {
    final goal = GoalItem(text: 'Project');
    final project = projectOverviews(
      [goal],
      {
        for (var n = 1; n <= 8; n++)
          '2026-11-0$n': [
            Task(id: 'moved', text: 'Write', goalId: goal.id),
            Task(text: 'Edit', status: TaskStatus.done, goalId: goal.id),
          ],
      },
      [],
    )[goal.id]!;
    final rows = project.recent((id) => id == 'moved' ? 'Approved' : null);
    expect(rows.length, 5);
    expect(rows.where((row) => row.result != null).single.day, '2026-11-08');
    expect(rows.last.day, '2026-11-05');
  });
  testWidgets('next task opens review and project title opens plan', (
    tester,
  ) async {
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    final goal = GoalItem(text: 'Research');
    store.goals.targets.add(goal);
    store.days[store.today] = [Task(text: 'Read', goalId: goal.id)];
    store.changed();
    await tester.pumpWidget(StickyApp(store: store));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Projects'));
    await tester.pumpAndSettle();
    expect(find.text('Tasks 0/1'), findsOneWidget);
    await tester.tap(find.text('Next · Read'));
    await tester.pumpAndSettle();
    expect(find.text('Task · ${store.today}'), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();
    store.days[store.today]!.first.status = TaskStatus.done;
    store.changed();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Recent activity'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Task date · '), findsOneWidget);
    expect(find.text('Read'), findsOneWidget);
    await tester.tap(find.text('Recent activity'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Research'));
    await tester.pumpAndSettle();
    expect(find.text('Project tasks'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });
}
