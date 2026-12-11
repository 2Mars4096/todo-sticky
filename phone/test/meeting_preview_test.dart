// Optional review captures: STICKY_SCREENSHOTS=/tmp/shots flutter test test/meeting_preview_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';
import 'package:sticky_todo/widgets/meeting_followups.dart';

import 'meeting_followups_test.dart' show FakeMeetings;

void main() {
  final output = Platform.environment['STICKY_SCREENSHOTS'];
  testWidgets('review meeting follow-ups', skip: output == null, (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 780);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final font = File('/System/Library/Fonts/Supplemental/Arial.ttf');
    await (FontLoader('Roboto')
          ..addFont(Future.value(ByteData.sublistView(font.readAsBytesSync()))))
        .load();
    await (FontLoader(
      'MaterialIcons',
    )..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'))).load();
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    final plan = store.addTask('Plan the launch');
    store.addTask('Write the announcement', parentId: plan.id);
    store.addTask('Reply to Mei about next week');
    final server = FakeMeetings();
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
    Future<void> capture(String name) async {
      expect(tester.takeException(), isNull);
      final boundary =
          key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      await tester.runAsync(() async {
        final image = await boundary.toImage(pixelRatio: 2);
        final data = await image.toByteData(format: ui.ImageByteFormat.png);
        await Directory(output!).create(recursive: true);
        await File('$output/$name.png')
            .writeAsBytes(data!.buffer.asUint8List());
        image.dispose();
      });
    }

    await capture('phone-meeting-line-360');
    await tester.tap(find.text('4 follow-ups from 2 meetings'));
    await tester.pumpAndSettle();
    await capture('phone-meeting-sheet-360');
    await tester.tap(find.byTooltip('Add to today').at(1));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Skip').last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    await capture('phone-meeting-sheet-acted-360');
    await tester.pump(const Duration(seconds: 7));
    await tester.pumpAndSettle();
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });
}
