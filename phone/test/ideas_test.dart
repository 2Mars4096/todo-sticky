import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/date_labels.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/screens/goal_plan_screen.dart';
import 'package:sticky_todo/screens/ideas_screen.dart';
import 'package:sticky_todo/services/ai_service.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

Future<StickyStore> open(MemoryPersistence disk) async {
  final store = StickyStore(
    persistence: disk,
    credentials: MemoryCredentials(),
  );
  await store.initialize();
  return store;
}

void main() {
  testWidgets(
    'project planning keeps local drafts and has no separate idea button',
    (tester) async {
      final store = await open(MemoryPersistence());
      store.goals.targets.add(GoalItem(id: 'g', text: 'Research'));
      store.saveIdea('Elsewhere', null);
      await tester.pumpWidget(
        MaterialApp(
          home: GoalPlanScreen(
            store: store,
            goalId: 'g',
            ai: AiService(store.credentials),
            openFocus: () {},
          ),
        ),
      );
      expect(find.byTooltip('Ideas'), findsNothing);
      expect(store.ideas.single.text, 'Elsewhere');
      await tester.pumpWidget(const SizedBox());
      store.dispose();
    },
  );

  test(
    'a restored idea cannot duplicate an already synced promotion',
    () async {
      final store = await open(MemoryPersistence());
      store.saveIdea('Restored', null);
      final idea = store.ideas.single;
      store.days['2026-10-11'] = [
        Task(id: idea.id, text: 'Changed on another device'),
      ];
      expect(store.promoteIdea(idea, '2026-12-01'), isFalse);
      expect(store.tasksFor('2026-12-01'), isEmpty);
      expect(store.ideas.single.text, 'Restored');
    },
  );
  test('ideas survive restart, stay local and promote only once', () async {
    final disk = MemoryPersistence();
    final original = await open(disk);
    original.goals.targets.add(GoalItem(id: 'g', text: 'Research'));
    original.saveIdea('Read next month', 'g');
    expect(
      jsonEncode(original.syncRecords()),
      isNot(contains('Read next month')),
    );
    await original.flush();
    original.dispose();
    final store = await open(disk);
    final idea = store.ideas.single;
    expect(idea.goalId, 'g');
    store.assignIdea(idea, null);
    expect(store.ideas.single.goalId, isNull);
    store.undo();
    expect(store.ideas.single.goalId, 'g');
    const date = '2026-12-31';
    store.promoteIdea(idea, date);
    store.promoteIdea(idea, date);
    expect(store.ideas, isEmpty);
    expect(store.tasksFor(date).single.goalId, 'g');
    store.undo();
    expect(store.tasksFor(date), isEmpty);
    expect(store.ideas.single.text, 'Read next month');
    store.discardIdea(idea);
    expect(store.ideas, isEmpty);
    store.undo();
    store.goals.targets.single.done = true;
    store.promoteIdea(idea, date);
    expect(store.tasksFor(date).single.goalId, isNull);
    await store.flush();
    final loaded = await open(disk);
    expect(loaded.ideas, isEmpty);
    expect(loaded.tasksFor(date).single.text, 'Read next month');
  });

  test('corrupt ideas keep their payload and never block tasks', () async {
    final disk = MemoryPersistence();
    final initial = await open(disk);
    disk.data = initial.toJson()..['ideas'] = 'corrupt';
    final store = await open(disk);
    expect(store.ready, isTrue);
    expect(store.ideasReadable, isFalse);
    expect(() => store.saveIdea('New', null), throwsStateError);
    store.addTask('Other task');
    await store.flush();
    expect(disk.data!['ideas'], 'corrupt');
  });

  for (final platform in [TargetPlatform.iOS, TargetPlatform.android]) {
    testWidgets('capture, correct and promote an idea on $platform', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(340, 700);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final store = await open(MemoryPersistence());
      store.goals.targets.add(GoalItem(id: 'g', text: 'Research'));
      await tester.pumpWidget(StickyApp(store: store));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byType(TextField).first,
        'Research: Compare cohorts',
      );
      expect(find.byTooltip('Ideas'), findsNothing);
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Add task'));
      await tester.pumpAndSettle();
      expect(store.selectedTasks.single.task.goalId, 'g');
      expect(store.ideas, isEmpty);
      final legacy = await open(MemoryPersistence());
      legacy.goals.targets.add(GoalItem(id: 'g', text: 'Research'));
      legacy.saveIdea('Research: Compare cohorts', 'g');
      await tester.pumpWidget(
        MaterialApp(home: LocalDraftsScreen(store: legacy)),
      );
      await tester.pumpAndSettle();
      expect(legacy.ideas.single.goalId, 'g');
      expect(legacy.selectedTasks, isEmpty);
      await tester.tap(find.byType(DropdownButton<String>).last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('No project').last);
      await tester.pumpAndSettle();
      expect(legacy.ideas.single.goalId, isNull);
      await tester.tap(find.text('Add to ${dayLabel(legacy.selectedDate)}'));
      await tester.pumpAndSettle();
      expect(legacy.selectedTasks.single.task.goalId, isNull);
      expect(legacy.ideas, isEmpty);
      await tester.tap(find.text('Undo'));
      await tester.pumpAndSettle();
      expect(legacy.ideas.single.text, 'Research: Compare cohorts');
      expect(legacy.selectedTasks, isEmpty);
      await tester.pumpWidget(const SizedBox());
      legacy.dispose();
      store.dispose();
    }, variant: TargetPlatformVariant.only(platform));
  }
}
