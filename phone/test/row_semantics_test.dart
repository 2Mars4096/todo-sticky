import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/app.dart';
import 'package:sticky_todo/services/persistence.dart';
import 'package:sticky_todo/state/sticky_store.dart';

void main() {
  testWidgets('a task row reads its name once and keeps its move actions', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final store = StickyStore(
      persistence: MemoryPersistence(),
      credentials: MemoryCredentials(),
    );
    await store.initialize();
    store.addTask('Book the room');
    store.addTask('Send the agenda');
    await tester.pumpWidget(StickyApp(store: store));
    await tester.pumpAndSettle();

    for (final name in ['Book the room', 'Send the agenda']) {
      final row = tester.getSemantics(find.text(name)).getSemanticsData();
      expect(name.allMatches(row.label), hasLength(1), reason: row.label);
      expect(row.label, isNot(contains('Reorder')));
      expect(row.tooltip, isNot(contains('Drag to reorder')));
      final actions = [
        for (final id in row.customSemanticsActionIds ?? const <int>[])
          CustomSemanticsAction.getAction(id)!.label,
      ];
      expect(actions, containsAll(['Move up', 'Move down']));
    }
    semantics.dispose();
  });
}
