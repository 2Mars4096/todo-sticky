import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/widgets/meeting_followups.dart';

/// A fake meeting-monitor server with two reviewed meetings.
class FakeMeetings {
  FakeMeetings({this.head = 2});
  final int head;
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
    final id = path.split('/')[1];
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

Future<MemoryMeetingSkipStore> pump(
  WidgetTester tester,
  FakeMeetings server, {
  MemoryMeetingSkipStore? skips,
}) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  final store = skips ?? MemoryMeetingSkipStore();
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: Column(
          children: [
            MeetingFollowups(
              key: UniqueKey(),
              request: server.call,
              onAdded: () {},
              skips: store,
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
    final skips = await pump(tester, server);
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
    expect(skips.value, {
      'planning/a-planning': [2],
    });
    // Reopening on this device keeps it hidden.
    await pump(tester, server, skips: skips);
    expect(find.text('3 follow-ups from 2 meetings'), findsOneWidget);
  });

  testWidgets('a finished meeting clears itself and the sheet closes', (
    tester,
  ) async {
    final server = FakeMeetings();
    final skips = await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    await tester.tap(rowButton('Share the retro board', 'Skip'));
    await tester.pump(const Duration(seconds: 7));
    await tester.pumpAndSettle();
    expect(server.calls.where((c) => c.$1 == 'todo-reviews/clear').single.$2, {
      'through': 1,
      'meeting_id': 'retro',
    });
    expect(find.text('Retro'), findsNothing);
    expect(skips.value, isEmpty);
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
    expect(server.calls.last.$1, 'todo-reviews/clear');
    expect(server.calls.last.$2, {'through': 2});
    expect(find.text('Meeting follow-ups'), findsNothing);
    expect(find.textContaining('follow-up'), findsNothing);
  });
}
