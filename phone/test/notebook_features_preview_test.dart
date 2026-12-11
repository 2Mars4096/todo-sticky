// Optional review captures: STICKY_SCREENSHOTS=/tmp/sticky-phone flutter test test/notebook_features_preview_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/models/models.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

void main() {
  final output = Platform.environment['STICKY_SCREENSHOTS'];
  testWidgets('long notes, diagrams and the Finished list', (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final font = File('/System/Library/Fonts/Supplemental/Arial.ttf');
    if (output != null && font.existsSync()) {
      await (FontLoader('Roboto')..addFont(
            Future.value(ByteData.sublistView(font.readAsBytesSync())),
          ))
          .load();
      await (FontLoader(
        'MaterialIcons',
      )..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'))).load();
    }
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    final long = ('Prepare the quarterly review notes. ' * 14).trim();
    store.addTask('Call the venue');
    store.addTask(long);
    store.addTask(
      'Release flow\n```mermaid\ngraph LR\n  A[Draft] --> B{Review}\n  B --> C[Ship]\n```',
    );
    final done = store.addTask('Book travel');
    store.updateTask(store.selectedDate, done.id, status: TaskStatus.done);
    store.preferences.showCompleted = false;
    final key = GlobalKey();
    await tester.pumpWidget(
      RepaintBoundary(
        key: key,
        child: StickyApp(store: store),
      ),
    );
    await tester.pumpAndSettle();
    Future<void> capture(String name) async {
      if (output == null) return;
      final boundary =
          key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      await tester.runAsync(() async {
        final image = await boundary.toImage(pixelRatio: 2);
        final data = await image.toByteData(format: ui.ImageByteFormat.png);
        await Directory(output).create(recursive: true);
        await File('$output/$name.png')
            .writeAsBytes(data!.buffer.asUint8List());
        image.dispose();
      });
    }

    expect(find.text('Show more'), findsOneWidget);
    expect(find.text('Mermaid diagram · drawn on web and Mac'), findsOneWidget);
    await capture('notes-long-and-diagram');
    await tester.tap(find.text('Show more'));
    // The row's double-tap-to-edit holds the gesture arena briefly.
    await tester.pump(kDoubleTapTimeout);
    await tester.pumpAndSettle();
    expect(find.text('Show less'), findsOneWidget);

    await tester.tap(find.byTooltip('Open navigation menu'));
    await tester.pumpAndSettle();
    await capture('drawer');
    await tester.tap(find.text('Finished'));
    await tester.pumpAndSettle();
    expect(find.text('Book travel'), findsOneWidget);
    expect(find.text('Call the venue'), findsNothing);
    await capture('finished');
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });
}
