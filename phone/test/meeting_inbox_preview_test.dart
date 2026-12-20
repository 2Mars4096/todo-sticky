// Optional review captures of the project-grouped inbox:
// STICKY_SCREENSHOTS=/tmp/shots flutter test test/meeting_inbox_preview_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';
import 'package:sticky_todo/widgets/meeting_followups.dart';

import 'meeting_followups_test.dart' show FakeMeetings;

FakeMeetings inbox() {
  final server = FakeMeetings(head: 6);
  Map<String, dynamic> meeting(
    String id,
    String title,
    int seq,
    String? project,
    List<String> actions,
  ) {
    server.actions[id] = [
      for (final (i, text) in actions.indexed)
        {
          'text': text,
          'owner': i == 0 ? 'Mei' : null,
          'evidence': [
            if (i.isEven) {'quote': 'Source passage for $text'},
          ],
          'pushed': false,
        },
    ];
    return {
      ...FakeMeetings.review(id, title, seq, actions.length),
      'project': ?project,
    };
  }

  server.reviews
    ..clear()
    ..addAll([
      meeting('sync', 'Launch sync', 6, 'Launch plan', [
        'Send the agenda',
        'Book the room for the customer walkthrough',
      ]),
      meeting('roadmap', '路线图评审', 5, '二〇二七年产品路线图与跨部门协作的长期规划和预算审查项目', [
        '整理各部门的预算需求并在周五前发给财务',
      ]),
      meeting('kickoff', 'Kickoff', 4, 'launch  PLAN', ['Draft notes']),
      meeting(
        'onboarding',
        'Onboarding review',
        3,
        'Customer onboarding redesign and the migration of legacy accounts',
        ['Share the migration checklist'],
      ),
      meeting('standup', 'Standup', 2, null, ['Reply to Mei']),
      meeting('retro', 'Retro', 1, '', ['Share the retro board']),
    ]);
  return server;
}

void main() {
  final output = Platform.environment['STICKY_SCREENSHOTS'];
  for (final (size, dark) in const [
    (Size(360, 640), false),
    (Size(430, 932), false),
    (Size(360, 640), true),
    (Size(430, 932), true),
  ]) {
    final name =
        '${size.width.round()}x${size.height.round()}'
        '${dark ? '-dark' : ''}';
    testWidgets(
      'review the inbox by project at $name',
      skip: output == null,
      (tester) async {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1;
        tester.platformDispatcher.platformBrightnessTestValue = dark
            ? Brightness.dark
            : Brightness.light;
        addTearDown(tester.view.reset);
        addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);
        await tester.runAsync(() async {
          final bytes = ByteData.sublistView(
            File('/System/Library/Fonts/Supplemental/Arial Unicode.ttf')
                .readAsBytesSync(),
          );
          for (final family in [
            'Roboto',
            'CupertinoSystemText',
            'CupertinoSystemDisplay',
            '.SF UI Text',
            '.SF UI Display',
          ]) {
            await (FontLoader(family)..addFont(Future.value(bytes))).load();
          }
          await (FontLoader('MaterialIcons')
                ..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf')))
              .load();
        });
        final store = StickyStore(
          persistence: MemoryPersistence(),
          credentials: MemoryCredentials(),
        );
        await store.initialize();
        store.addTask('Plan the launch');
        final server = inbox();
        final key = GlobalKey();
        await tester.pumpWidget(
          RepaintBoundary(
            key: key,
            child: StickyApp(
              store: store,
              meetingBuilder: (_) =>
                  MeetingFollowups(request: server.call, onAdded: () {}),
            ),
          ),
        );
        await tester.pumpAndSettle();
        Future<void> capture(String label) async {
          expect(tester.takeException(), isNull);
          final boundary =
              key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
          await tester.runAsync(() async {
            final image = await boundary.toImage(pixelRatio: 2);
            final data = await image.toByteData(format: ui.ImageByteFormat.png);
            await Directory(output!).create(recursive: true);
            await File(
              '$output/inbox-${defaultTargetPlatform.name}-$name-$label.png',
            ).writeAsBytes(data!.buffer.asUint8List());
            image.dispose();
          });
        }

        await tester.tap(find.text('7 follow-ups from 6 meetings'));
        await tester.pumpAndSettle();
        await capture('open');
        await tester.tap(find.text('Launch plan'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 90));
        await capture('folding');
        await tester.pumpAndSettle();
        await capture('folded');
        await tester.pumpWidget(const SizedBox());
        store.dispose();
      },
      variant: TargetPlatformVariant(const {
        TargetPlatform.android,
        TargetPlatform.iOS,
      }),
    );
  }
}
