import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/interface_locale.dart';
import 'package:sticky_todo/services/sync_display.dart';
import 'package:sticky_todo/services/cloud_sync.dart';
import 'package:sticky_todo/widgets/sync_progress.dart';

void main() {
  tearDown(() => currentLanguage = 'en');
  test('display translations preserve authored values and merge-choice identity in all locales', () {
    const issue = MergeIssue(
      '/tasks/text/status',
      'Goals and routines · Status',
      'todo',
      'done',
    );
    final before = canonicalJson(issue.toJson());
    for (final tag in languageNames.keys) {
      currentLanguage = tag;
      expect(
        mergeIssueDisplayLabel(issue, 'day:2026-11-26'),
        'Goals and routines · ${ui('Status')}',
      );
      expect(displayMergeValue('Deleted'), 'Deleted');
      expect(
        displayMergeValue({
          'text': 'Save {0}',
          'subtasks': [
            {'text': 'Goals'},
          ],
        }),
        'Save {0}\nGoals',
      );
      expect(displayMergeValue(false, 'done'), ui('No'));
      expect(displayMergeValue('todo', 'status'), ui('To do'));
      expect(syncStageLabel('Reading cloud'), ui('Reading cloud'));
      expect(syncFieldLabel('__proto__'), '__proto__');
      expect(focusDestinationLabel('Moon'), ui('Moon'));
      expect(focusDestinationLabel('LEO'), 'LEO');
      expect(canonicalJson(issue.toJson()), before);
    }
  });
  testWidgets(
    'active sync progress repaints its stage and page on locale change',
    (tester) async {
      final now = DateTime.now();
      final progress = CloudSyncProgress(
        stage: 'Reading cloud',
        page: 2,
        completed: 1,
        total: 3,
        startedAt: now,
        updatedAt: now,
      );
      for (final tag in languageNames.keys) {
        currentLanguage = tag;
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(body: SyncProgressView(progress: progress)),
          ),
        );
        expect(
          find.text('${ui('Reading cloud')} · ${ui('Page {0}', [2])}'),
          findsOneWidget,
        );
        expect(progress.stage, 'Reading cloud');
      }
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
