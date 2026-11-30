import 'package:flutter_test/flutter_test.dart';
import 'package:sticky_todo/widgets/tree_drag.dart';

/// Drags [grip] the way a finger does: down, then in small moves to [to],
/// then up. [to] is a global position.
Future<void> dragGripTo(WidgetTester tester, Finder grip, Offset to) async {
  final from = tester.getCenter(grip);
  final gesture = await tester.startGesture(from);
  await tester.pump();
  for (var i = 1; i <= 12; i++) {
    await gesture.moveTo(Offset.lerp(from, to, i / 12)!);
    await tester.pump(const Duration(milliseconds: 16));
  }
  await gesture.up();
  await tester.pumpAndSettle();
}

/// A point just inside the lower (or upper) edge of the drop zone of the row
/// titled [title], at the horizontal position [x].
Offset besideTitle(
  WidgetTester tester,
  String title, {
  required double x,
  bool upper = false,
}) {
  final zone = tester.getRect(
    find
        .ancestor(
          of: find.text(title).first,
          matching: find.byType(TreeDropTarget),
        )
        .first,
  );
  return Offset(x, upper ? zone.top + 6 : zone.bottom - 6);
}
