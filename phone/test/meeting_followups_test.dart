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

  testWidgets('Add all centres on the title line, not on title and date', (
    tester,
  ) async {
    final server = FakeMeetings();
    await pump(tester, server);
    await openSheet(tester, '4 follow-ups from 2 meetings');
    final label = tester.getRect(find.text('Add all'));
    final title = tester.getRect(find.text('Planning'));
    // Title lines are 22 px; the label centres on the first one.
    expect(label.center.dy, closeTo(title.top + 11, 0.5));
    // The title sits where a meeting without Add all puts it.
    final retro = tester.getRect(find.text('Retro'));
    final planningGroup = tester.getRect(find.text('Planning'));
    expect(planningGroup.height, retro.height);
    expect(
      tester.getSize(find.widgetWithText(TextButton, 'Add all')).height,
      greaterThanOrEqualTo(48),
    );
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

  group('by project', projectTests);
}

/// Five meetings: two of one project written two ways, one of another, one
/// with an empty project and one from a host without the field.
FakeMeetings projectMeetings() {
  final server = FakeMeetings(head: 5);
  Map<String, dynamic> meeting(String id, String title, int seq, String? p) => {
    ...FakeMeetings.review(id, title, seq, 1),
    'project': ?p,
  };
  server.reviews
    ..clear()
    ..addAll([
      meeting('sync', 'Launch sync', 5, 'Launch  plan'),
      meeting('standup', 'Standup', 4, null),
      meeting('budget', 'Budget review', 3, 'Finance'),
      meeting('kickoff', 'Kickoff', 2, 'launch PLAN'),
      meeting('oneonone', 'One on one', 1, ''),
    ]);
  for (final id in ['sync', 'standup', 'budget', 'kickoff', 'oneonone']) {
    server.actions[id] = [
      {'text': 'Follow up on $id', 'evidence': [], 'pushed': false},
    ];
  }
  server.actions['sync']!.add({
    'text': 'Send the launch notes',
    'evidence': [],
    'pushed': false,
  });
  return server;
}

Finder projectHeader(String label) => find.ancestor(
  of: find.text(label),
  matching: find.byWidgetPredicate(
    (w) => w is Semantics && w.properties.expanded != null,
  ),
);

void projectTests() {
  testWidgets('groups meetings by project ignoring case and spacing', (
    tester,
  ) async {
    await pump(tester, projectMeetings());
    tester.view.physicalSize = const Size(390, 1400);
    await openSheet(tester, '6 follow-ups from 5 meetings');
    // The label is written as on the most recent review, spaces collapsed.
    expect(find.text('Launch plan'), findsOneWidget);
    expect(find.text('launch PLAN'), findsNothing);
    expect(find.text('Finance'), findsOneWidget);
    expect(find.textContaining('No project'), findsNothing);
    double top(String text) => tester.getTopLeft(find.text(text)).dy;
    // Groups first, by their newest meeting; then meetings on their own,
    // newest first.
    final order = [
      'Launch plan',
      'Launch sync',
      'Kickoff',
      'Finance',
      'Budget review',
      'Standup',
      'One on one',
    ];
    for (var i = 1; i < order.length; i++) {
      expect(top(order[i]), greaterThan(top(order[i - 1])), reason: order[i]);
    }
    // The header counts the project's open suggestions across its meetings.
    expect(
      find.descendant(
        of: projectHeader('Launch plan'),
        matching: find.text('3'),
      ),
      findsOneWidget,
    );
    // Meetings in a project sit one step in, level with the project name.
    expect(
      tester.getTopLeft(find.text('Launch sync')).dx,
      tester.getTopLeft(find.text('Launch plan')).dx,
    );
    expect(
      tester.getTopLeft(find.text('Standup')).dx,
      tester.getTopLeft(find.text('Launch plan')).dx - 20,
    );
  });

  testWidgets('a project folds and stays folded across a refresh', (
    tester,
  ) async {
    final server = projectMeetings();
    await pump(tester, server);
    tester.view.physicalSize = const Size(390, 1400);
    await openSheet(tester, '6 follow-ups from 5 meetings');
    await tester.tap(find.text('Launch plan'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    // Mid-way the rows are still there; a second tap turns the fold around.
    expect(find.text('Kickoff'), findsOneWidget);
    await tester.tap(find.text('Launch plan'));
    await tester.pumpAndSettle();
    expect(find.text('Kickoff'), findsOneWidget);
    await tester.tap(find.text('Launch plan'));
    await tester.pumpAndSettle();
    expect(find.text('Kickoff'), findsNothing);
    expect(find.text('Follow up on sync'), findsNothing);
    expect(find.text('Budget review'), findsOneWidget);
    expect(
      tester.getSemantics(find.text('Launch plan')),
      matchesSemantics(
        isButton: true,
        hasExpandedState: true,
        isExpanded: false,
        hasTapAction: true,
        hasFocusAction: true,
        isFocusable: true,
        label: 'Launch plan, 3 follow-ups from 2 meetings',
      ),
    );
    // A refresh with a new meeting keeps the fold.
    server.reviews.insert(0, {
      ...FakeMeetings.review('later', 'Later', 6, 1),
      'project': 'LAUNCH plan',
    });
    server.actions['later'] = [
      {'text': 'Follow up on later', 'evidence': [], 'pushed': false},
    ];
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(find.text('LAUNCH plan'), findsOneWidget);
    expect(find.text('Later'), findsNothing);
    expect(
      find.descendant(
        of: projectHeader('LAUNCH plan'),
        matching: find.text('4'),
      ),
      findsOneWidget,
    );
  });

  testWidgets('folding is instant with reduced motion', (tester) async {
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    await pump(tester, projectMeetings());
    tester.view.physicalSize = const Size(390, 1400);
    await openSheet(tester, '6 follow-ups from 5 meetings');
    await tester.tap(find.text('Launch plan'));
    await tester.pump();
    expect(find.text('Kickoff'), findsNothing);
  });

  testWidgets('adds a project with one request per meeting', (tester) async {
    final server = projectMeetings();
    await pump(tester, server);
    tester.view.physicalSize = const Size(390, 1400);
    await openSheet(tester, '6 follow-ups from 5 meetings');
    await tester.tap(find.byTooltip('Add 3 to today'));
    await tester.pumpAndSettle();
    final pushes = server.calls
        .where((c) => c.$2 != null && c.$1.endsWith('/todo-push'))
        .toList();
    expect(
      [for (final c in pushes) c.$1],
      ['meetings/sync/todo-push', 'meetings/kickoff/todo-push'],
    );
    expect([for (final c in pushes) (c.$2!['actions'] as List).length], [2, 1]);
    expect({for (final c in pushes) c.$2!['request_id']}, hasLength(2));
    expect(find.text('Added to your Dockit notebook'), findsNWidgets(3));
    // Both meetings finish and clear themselves; the others stay.
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
    expect(find.text('Launch plan'), findsNothing);
    expect(find.text('Finance'), findsOneWidget);
    expect(find.text('Standup'), findsOneWidget);
  });

  testWidgets('skips a project in one step with one Undo', (tester) async {
    final server = projectMeetings();
    await pump(tester, server);
    tester.view.physicalSize = const Size(390, 1400);
    await openSheet(tester, '6 follow-ups from 5 meetings');
    Finder skip() => find.descendant(
      of: find
          .ancestor(
            of: projectHeader('Launch plan'),
            matching: find.byType(Row),
          )
          .last,
      matching: find.byTooltip('Skip all'),
    );
    List<Map<String, dynamic>?> skips() => [
      for (final c in server.calls)
        if (c.$1 == 'todo-reviews/skip') c.$2,
    ];
    await tester.tap(skip());
    await tester.pump();
    // No question first: the project goes at once, one request per meeting.
    expect(find.byType(AlertDialog), findsNothing);
    expect(find.text('Launch plan'), findsNothing);
    expect(find.text('Finance'), findsOneWidget);
    expect(find.text('Skipped'), findsOneWidget);
    await tester.pump();
    expect(skips(), [
      {
        'meeting_id': 'sync',
        'analysis_id': 'a-sync',
        'skip': [0, 1],
        'restore': <int>[],
      },
      {
        'meeting_id': 'kickoff',
        'analysis_id': 'a-kickoff',
        'skip': [0],
        'restore': <int>[],
      },
    ]);
    // One Undo brings the whole project back.
    await tester.tap(find.text('Undo'));
    await tester.pumpAndSettle();
    expect(find.text('Launch plan'), findsOneWidget);
    expect(find.text('Follow up on kickoff'), findsOneWidget);
    expect(find.text('Send the launch notes'), findsOneWidget);
    expect(skips().skip(2), [
      {
        'meeting_id': 'sync',
        'analysis_id': 'a-sync',
        'skip': <int>[],
        'restore': [0, 1],
      },
      {
        'meeting_id': 'kickoff',
        'analysis_id': 'a-kickoff',
        'skip': <int>[],
        'restore': [0],
      },
    ]);
    // Skipped again and left: once Undo is gone each meeting clears itself.
    await tester.tap(skip());
    await tester.pump(const Duration(seconds: 7));
    await tester.pumpAndSettle();
    expect(
      [
        for (final c in server.calls)
          if (c.$1 == 'todo-reviews/clear') c.$2,
      ],
      [
        {'through': 5, 'meeting_id': 'sync'},
        {'through': 2, 'meeting_id': 'kickoff'},
      ],
    );
    expect(find.text('3 follow-ups from 3 meetings'), findsOneWidget);
  });

  testWidgets('the saved copy keeps each meeting’s project', (tester) async {
    final server = projectMeetings();
    final saved = await pump(tester, server);
    expect(
      [for (final r in saved.value!['reviews'] as List) r['project']],
      ['Launch  plan', null, 'Finance', 'launch PLAN', ''],
    );
    server.offline = true;
    await pump(tester, server, saved: saved);
    tester.view.physicalSize = const Size(390, 1400);
    await openSheet(tester, '6 follow-ups from 5 meetings');
    expect(find.text('Launch plan'), findsOneWidget);
    expect(
      tester.getTopLeft(find.text('Kickoff')).dx,
      tester.getTopLeft(find.text('Launch plan')).dx,
    );
  });

  testWidgets('a project header holds enlarged text without overlap', (
    tester,
  ) async {
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final server = projectMeetings();
    server.reviews.first['project'] = '二〇二七年产品路线图与跨部门协作的长期规划和预算审查项目';
    await pump(tester, server);
    tester.view.physicalSize = const Size(360, 640);
    await openSheet(tester, '6 follow-ups from 5 meetings');
    final header = projectHeader('二〇二七年产品路线图与跨部门协作的长期规划和预算审查项目');
    expect(tester.getSize(header).height, greaterThanOrEqualTo(48));
    expect(
      tester.getTopRight(find.text('二〇二七年产品路线图与跨部门协作的长期规划和预算审查项目')).dx,
      lessThanOrEqualTo(
        tester
            .getTopLeft(find.descendant(of: header, matching: find.text('2')))
            .dx,
      ),
    );
    expect(tester.takeException(), isNull);
  });

  for (final size in const [Size(360, 640), Size(430, 932)]) {
    testWidgets(
      'project rows share the suggestion grid at ${size.width}',
      (tester) async {
        final server = projectMeetings();
        server.reviews.first['project'] = '二〇二七年产品路线图与跨部门协作的长期规划和预算审查项目';
        server.reviews[2]['project'] =
            'Customer onboarding redesign and the migration of legacy accounts';
        await pump(tester, server);
        tester.view.physicalSize = size;
        tester.view.physicalSize = const Size(390, 1400);
        await openSheet(tester, '6 follow-ups from 5 meetings');
        final headers = find.byWidgetPredicate(
          (w) => w is Semantics && w.properties.expanded != null,
        );
        expect(headers, findsNWidgets(3));
        final suggestion = find
            .ancestor(
              of: find.text('Follow up on kickoff'),
              matching: find.byType(Padding),
            )
            .at(1);
        final suggestionSkip = tester.getCenter(
          find.descendant(of: suggestion, matching: find.byTooltip('Skip')),
        );
        final suggestionAdd = tester.getCenter(
          find.descendant(
            of: suggestion,
            matching: find.byTooltip('Add to today'),
          ),
        );
        final counts = <double>[];
        for (var i = 0; i < 3; i++) {
          final header = headers.at(i);
          final row = find
              .ancestor(of: header, matching: find.byType(Row))
              .first;
          final name = find.descendant(
            of: header,
            matching: find.byWidgetPredicate(
              (w) => w is Text && w.maxLines == 1 && w.textAlign == null,
            ),
          );
          final count = find.descendant(
            of: header,
            matching: find.byWidgetPredicate(
              (w) => w is Text && w.textAlign == TextAlign.end,
            ),
          );
          final chevron = find.descendant(
            of: header,
            matching: find.byIcon(Icons.chevron_right_rounded),
          );
          final skip = tester.getCenter(
            find.descendant(of: row, matching: find.byTooltip('Skip all')),
          );
          final add = tester.getCenter(
            find.descendant(
              of: row,
              matching: find.byWidgetPredicate(
                (w) =>
                    w is IconButton &&
                    w.icon is Icon &&
                    (w.icon as Icon).icon == Icons.add,
              ),
            ),
          );
          // Header actions sit in the suggestions' Skip and Add columns.
          expect(skip.dx, suggestionSkip.dx);
          expect(add.dx, suggestionAdd.dx);
          // Chevron, name, count and buttons share one centre line.
          final line = tester.getCenter(name).dy;
          expect(
            tester.getCenter(chevron).dy,
            moreOrLessEquals(line, epsilon: .5),
          );
          double baseline(Finder text) {
            final box = tester.renderObject<RenderBox>(
              find.descendant(of: text, matching: find.byType(RichText)),
            );
            return box
                .localToGlobal(
                  Offset(
                    0,
                    box.getDryBaseline(
                      box.constraints,
                      TextBaseline.alphabetic,
                    )!,
                  ),
                )
                .dy;
          }

          expect(baseline(count), baseline(name));
          expect(skip.dy, moreOrLessEquals(line, epsilon: .5));
          expect(tester.getSize(header).height, greaterThanOrEqualTo(48));
          // A long name ends before the count column.
          expect(
            tester.getTopRight(name).dx,
            lessThanOrEqualTo(tester.getTopLeft(count).dx),
          );
          counts.add(tester.getTopRight(count).dx);
        }
        // Counts line up in one column.
        expect(counts.toSet(), hasLength(1));
        expect(tester.takeException(), isNull);
      },
      variant: TargetPlatformVariant(const {
        TargetPlatform.android,
        TargetPlatform.iOS,
      }),
    );
  }
}
