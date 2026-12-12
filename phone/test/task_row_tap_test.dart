import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

void main() {
  testWidgets('a row opens on the first frame; a double tap still edits', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    await tester.pumpWidget(StickyApp(store: store));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'Call the dentist');
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Add task'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('More task actions'), findsNothing);

    await tester.tap(find.text('Call the dentist'));
    await tester.pump();
    // Not held for the double-tap timeout.
    expect(find.byTooltip('More task actions'), findsOneWidget);
    await tester.pumpAndSettle();

    await tester.tap(find.text('Call the dentist'));
    await tester.pump(const Duration(milliseconds: 80));
    await tester.tap(find.text('Call the dentist'));
    await tester.pumpAndSettle();
    expect(find.widgetWithText(TextField, 'Task'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    store.dispose();
  });
}
