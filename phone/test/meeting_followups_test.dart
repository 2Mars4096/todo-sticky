import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/services/cloud_sync.dart' show CloudFailure;
import 'package:sticky_todo/widgets/meeting_followups.dart';

/// A fake meeting-monitor server with two reviewed meetings.
class FakeMeetings {
  FakeMeetings({this.head = 2});
  final int head;
  bool offline = false;

  /// Status to refuse the next add with, once.
  int? refuseAdd;

  /// Status to refuse every skip with, as a host without the route does.
  int? refuseSkip;
  final calls = <(String, Map<String, dynamic>?)>[];
  late final reviews = <Map<String, dynamic>>[
    review('planning', 'Planning', 2, 3),
    review('retro', 'Retro', 1, 1),
  ];
  final actions = <String, List<Map<String, dynamic>>>{
    'planning': [
      for (final text in ['Send the agenda', 'Book the room', 'Draft notes'])
        {
          'text': text,
          'owner': text == 'Send the agenda' ? 'Mei' : null,
          'evidence': [
            {'quote': 'Source passage for $text'},
          ],
          'pushed': false,
        },
    ],
    'retro': [
      {'text': 'Share the retro board', 'evidence': [], 'pushed': false},
    ],
  };

  static Map<String, dynamic> review(String id, String title, int seq, int n) =>
      {
        'meeting_id': id,
        'analysis_id': 'a-$id',
        'title': title,
        'count': n,
        'indices': [for (var i = 0; i < n; i++) i],
        'sequence': seq,
        'reviewed_at': '2026-12-01T10:00:00Z',
      };

  Future<Map<String, dynamic>> call(
    String path, [
    Map<String, dynamic>? body,
  ]) async {
    if (offline) throw CloudFailure(0, 'offline');
    calls.add((path, body));
    if (path.endsWith('/refresh')) {
      return {
        'head': head,
        'before': null,
        'reviews': [...reviews],
      };
    }
    if (path == 'todo-reviews/clear') {
      final meeting = body!['meeting_id'];
      reviews.removeWhere(
        (r) =>
            (r['sequence'] as int) <= body['through'] &&
            (meeting == null || r['meeting_id'] == meeting),
      );
      return {'cleared': true};
    }
    if (path == 'todo-reviews/skip') {
      if (refuseSkip != null) throw CloudFailure(refuseSkip!, 'Not found');
      // Skips follow the account: the fake keeps them on the review, as the server does.
      final review = reviews.firstWhere(
        (r) => r['meeting_id'] == body!['meeting_id'],
      );
      final set = {...(review['skipped'] as List? ?? const []).cast<int>()}
        ..addAll((body!['skip'] as List).cast<int>())
        ..removeAll((body['restore'] as List).cast<int>());
      if (set.isEmpty) {
        review.remove('skipped');
      } else {
        review['skipped'] = set.toList()..sort();
      }
      return {'skipped': true};
    }
    final id = path.split('/')[1];
    if (body != null && refuseAdd != null) {
      final status = refuseAdd!;
      refuseAdd = null;
      throw CloudFailure(status, 'Refresh meeting follow-ups and try again');
    }
    if (body != null) {
      for (final a in body['actions'] as List) {
        actions[id]![a['index'] as int]['pushed'] = true;
      }
      return {
        'source_revision': 1,
        'records': [
          {'record_type': 'task', 'record_id': 'canonical'},
        ],
      };
    }
    return {
      'analysis_id': 'a-$id',
      'analysis_fingerprint': 'digest',
      'transcript_revision': 1,
      'todo_indices': [for (var i = 0; i < actions[id]!.length; i++) i],
      'actions': [
        for (final a in actions[id]!) {...a},
      ],
    };
  }

  List<Map<String, dynamic>> pushes() => [
    for (final c in calls)
      if (c.$2 != null && c.$1.endsWith('/todo-push')) c.$2!,
  ];
}

Future<MemoryMeetingFollowupStore> pump(
  WidgetTester tester,
  FakeMeetings server, {
  MemoryMeetingFollowupStore? saved,
}) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  final store = saved ?? MemoryMeetingFollowupStore();
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: Column(
          children: [
            MeetingFollowups(
              key: UniqueKey(),
              request: server.call,
              onAdded: () {},
              saved: store,
            ),
          ],
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return store;
}

Finder rowButton(String text, String tooltip) => find.descendant(
  of: find.ancestor(of: find.text(text), matching: find.byType(Padding)).at(1),
  matching: find.byTooltip(tooltip),
);

Future<void> openSheet(WidgetTester tester, String line) async {
  await tester.tap(find.text(line));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('shows one line only while suggestions wait', (tester) async {
    final server = FakeMeetings();
    await pump(tester, server);
    expect(find.text('4 follow-ups from 2 meetings'), findsOneWidget);
    server.reviews.clear();
    await pump(tester, server);
    expect(find.textContaining('follow-up'), findsNothing);
  });

  testWidgets('adds one suggestion and marks it added', (tester) async {
    final server = FakeMeetings();
    await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    expect(find.text('Meeting follow-ups'), findsOneWidget);
    // Meetings are open: every suggestion shows without unfolding.
    expect(find.text('Send the agenda'), findsOneWidget);
    expect(find.text('Share the retro board'), findsOneWidget);
    expect(find.text('Mei'), findsOneWidget);
    await tester.tap(rowButton('Book the room', 'Add to today'));
    await tester.pumpAndSettle();
    final push = server.pushes().single;
    expect(push['actions'], [
      {'index': 1, 'text': 'Book the room', 'due_date': null},
    ]);
    expect(push['request_id'], isNotEmpty);
    expect(find.text('Added to your Dockit notebook'), findsOneWidget);
    // Evidence opens on request.
    await tester.tap(find.text('Transcript').first);
    await tester.pumpAndSettle();
    expect(find.text('Source passage for Send the agenda'), findsOneWidget);
  });

  testWidgets('skip hides a suggestion, Undo brings it back, and it is kept', (
    tester,
  ) async {
    final server = FakeMeetings();
    final saved = await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    await tester.tap(rowButton('Draft notes', 'Skip'));
    await tester.pump();
    expect(find.text('Draft notes'), findsNothing);
    expect(find.text('Skipped'), findsOneWidget);
    await tester.tap(find.text('Undo'));
    await tester.pump();
    expect(find.text('Draft notes'), findsOneWidget);
    await tester.tap(rowButton('Draft notes', 'Skip'));
    await tester.pump(const Duration(seconds: 7));
    await tester.pumpAndSettle();
    expect(saved.value!['skipped'], {
      'planning/a-planning': [2],
    });
    // Reopening on this device keeps it hidden.
    await pump(tester, server, saved: saved);
    expect(find.text('3 follow-ups from 2 meetings'), findsOneWidget);
  });

  testWidgets('a finished meeting clears itself and the sheet closes', (
    tester,
  ) async {
    final server = FakeMeetings();
    final saved = await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    await tester.tap(rowButton('Share the retro board', 'Skip'));
    await tester.pump(const Duration(seconds: 7));
    await tester.pumpAndSettle();
    expect(server.calls.where((c) => c.$1 == 'todo-reviews/clear').single.$2, {
      'through': 1,
      'meeting_id': 'retro',
    });
    expect(find.text('Retro'), findsNothing);
    expect(saved.value!['skipped'], isEmpty);
    await tester.tap(find.text('Add all'));
    await tester.pumpAndSettle();
    expect(server.pushes().last['actions'], hasLength(3));
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
    // Both meetings are done: the sheet and the line are gone.
    expect(find.text('Meeting follow-ups'), findsNothing);
    expect(find.textContaining('follow-up'), findsNothing);
  });

  testWidgets('Add all sends at most 40 suggestions per request', (
    tester,
  ) async {
    final server = FakeMeetings();
    server.actions['planning'] = [
      for (var i = 0; i < 45; i++)
        {'text': 'Step $i', 'evidence': [], 'pushed': false},
    ];
    server.reviews[0] = FakeMeetings.review('planning', 'Planning', 2, 45);
    await pump(tester, server);
    await openSheet(tester, '46 follow-ups from 2 meetings');
    await tester.tap(find.text('Add all').first);
    await tester.pumpAndSettle();
    expect(
      [for (final p in server.pushes()) (p['actions'] as List).length],
      [40, 5],
    );
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
  });

  testWidgets('Skip all asks first and clears through the newest review', (
    tester,
  ) async {
    final server = FakeMeetings();
    await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    await tester.tap(find.widgetWithText(TextButton, 'Skip all'));
    await tester.pumpAndSettle();
    expect(find.text('Skip all meeting follow-ups?'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Skip all'));
    await tester.pumpAndSettle();
    expect(server.calls.where((c) => c.$1 == 'todo-reviews/clear').single.$2, {
      'through': 2,
    });
    expect(find.text('Meeting follow-ups'), findsNothing);
    expect(find.textContaining('follow-up'), findsNothing);
  });

  testWidgets('opens from the saved copy without the server', (tester) async {
    final server = FakeMeetings();
    final saved = await pump(tester, server);
    server.offline = true;
    final before = server.calls.length;
    await pump(tester, server, saved: saved);
    expect(find.text('4 follow-ups from 2 meetings'), findsOneWidget);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    expect(find.text('Send the agenda'), findsOneWidget);
    expect(find.byType(LinearProgressIndicator), findsNothing);
    expect(find.textContaining('unreachable'), findsNothing);
    expect(server.calls.length, before);
  });

  testWidgets('fresh suggestions are not fetched again; stale ones are', (
    tester,
  ) async {
    final server = FakeMeetings();
    final saved = await pump(tester, server);
    int previews() => server.calls
        .where((c) => c.$2 == null && c.$1.endsWith('/todo-push'))
        .length;
    expect(previews(), 2);
    await pump(tester, server, saved: saved);
    expect(previews(), 2);
    (saved.value!['previews'] as Map)['retro/a-retro']['fetchedAt'] =
        '2026-01-01T00:00:00Z';
    await pump(tester, server, saved: saved);
    expect(previews(), 3);
  });

  testWidgets(
    'an add made offline waits, survives a restart and is sent once',
    (tester) async {
      final server = FakeMeetings();
      final saved = await pump(tester, server);
      server.offline = true;
      await openSheet(tester, '4 follow-ups from 2 meetings');
      await tester.tap(rowButton('Book the room', 'Add to today'));
      await tester.pumpAndSettle();
      expect(find.text('Waiting to add'), findsOneWidget);
      expect(server.pushes(), isEmpty);
      // Restart while still offline: the add is still waiting.
      await pump(tester, server, saved: saved);
      expect(find.text('3 follow-ups from 2 meetings'), findsOneWidget);
      final id =
          ((saved.value!['pending'] as List).single
              as Map)['body']['request_id'];
      // Back online: the next start sends it exactly once.
      server.offline = false;
      await pump(tester, server, saved: saved);
      expect(server.pushes().single['request_id'], id);
      expect(saved.value!['pending'], isEmpty);
      await openSheet(tester, '3 follow-ups from 2 meetings');
      expect(find.text('Added to your Dockit notebook'), findsOneWidget);
      expect(find.text('Waiting to add'), findsNothing);
    },
  );

  testWidgets('a refused add is undone and explained', (tester) async {
    final server = FakeMeetings()..refuseAdd = 409;
    await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    await tester.tap(rowButton('Book the room', 'Add to today'));
    await tester.pumpAndSettle();
    expect(find.text('Added to your Dockit notebook'), findsNothing);
    expect(find.text('Waiting to add'), findsNothing);
    expect(rowButton('Book the room', 'Add to today'), findsOneWidget);
    expect(
      find.text('Refresh meeting follow-ups and try again'),
      findsOneWidget,
    );
  });

  testWidgets('a skip reaches the account and hides it on another device', (
    tester,
  ) async {
    final server = FakeMeetings();
    await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    await tester.tap(rowButton('Book the room', 'Skip'));
    await tester.pumpAndSettle();
    expect(server.calls.where((c) => c.$1 == 'todo-reviews/skip').single.$2, {
      'meeting_id': 'planning',
      'analysis_id': 'a-planning',
      'skip': [1],
      'restore': <int>[],
    });
    await tester.pumpWidget(const SizedBox());
    // A second device starts with no saved copy of its own.
    await pump(tester, server);
    await openSheet(tester, '3 follow-ups from 2 meetings');
    expect(find.text('Book the room'), findsNothing);
    expect(find.text('Draft notes'), findsOneWidget);
  });

  testWidgets('a host without synced skips keeps the skip here quietly', (
    tester,
  ) async {
    final server = FakeMeetings()..refuseSkip = 404;
    await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    await tester.tap(rowButton('Book the room', 'Skip'));
    await tester.pumpAndSettle();
    expect(find.text('Book the room'), findsNothing);
    expect(find.textContaining('Not found'), findsNothing);
    expect(find.text('Draft notes'), findsOneWidget);
  });

  testWidgets('a meeting finished offline is cleared when back online', (
    tester,
  ) async {
    final server = FakeMeetings();
    final saved = await pump(tester, server);
    server.offline = true;
    await openSheet(tester, '4 follow-ups from 2 meetings');
    await tester.tap(rowButton('Share the retro board', 'Skip'));
    await tester.pump(const Duration(seconds: 7));
    await tester.pumpAndSettle();
    expect(find.text('Retro'), findsNothing);
    expect(
      [for (final op in saved.value!['pending'] as List) op['kind']],
      ['skip', 'clear'],
    );
    server.offline = false;
    await pump(tester, server, saved: saved);
    expect(server.calls.where((c) => c.$1 == 'todo-reviews/clear').single.$2, {
      'through': 1,
      'meeting_id': 'retro',
    });
    expect(find.text('3 follow-ups from 1 meeting'), findsOneWidget);
  });
}
