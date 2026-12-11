import 'package:flutter/material.dart';

import '../app.dart';
import '../interface_locale.dart';
import '../state/sticky_store.dart';
import 'notebook_motion.dart';

/// Horizontal finger travel that changes the drop level by one.
const treeLevelWidth = 24.0;

/// One task or step being dragged by its grip. Moving up and down picks the
/// gap between rows; moving sideways from where the drag began picks the
/// level: right makes it a step of the row above, left moves it out.
class TreeDrag {
  TreeDrag({required this.date, required this.id, required this.depth});

  final String date;
  final String id;
  final int depth;
  Offset? start;
  Offset pointer = Offset.zero;

  /// Where the dragged row would land, shown under it while dragging.
  final destination = ValueNotifier<String?>(null);
  Object? _owner;

  int get projectedLevel {
    final from = start ?? pointer;
    return depth + ((pointer.dx - from.dx) / treeLevelWidth).round();
  }

  void show(Object owner, String? label) {
    _owner = owner;
    destination.value = label;
  }

  void clear(Object owner) {
    if (_owner != owner) return;
    _owner = null;
    destination.value = null;
  }
}

/// Lets rows start and end a notebook drag so the notebook can scroll near
/// its edges, and tells rows which one is moving.
class TreeDragScope extends InheritedWidget {
  const TreeDragScope({
    super.key,
    required this.active,
    required this.onStart,
    required this.onUpdate,
    required this.onEnd,
    required super.child,
  });

  final ValueNotifier<TreeDrag?> active;
  final void Function(TreeDrag drag) onStart;
  final void Function(Offset pointer) onUpdate;
  final VoidCallback onEnd;

  static TreeDragScope? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<TreeDragScope>();

  @override
  bool updateShouldNotify(TreeDragScope oldWidget) =>
      active != oldWidget.active;
}

/// The drop zone over one row's title line. The upper half drops before the
/// row at its own level. The lower half drops after it at the projected
/// level, between [minLevel] and one level deeper than the row.
class TreeDropTarget extends StatefulWidget {
  const TreeDropTarget({
    super.key,
    required this.store,
    required this.date,
    required this.rowId,
    required this.depth,
    required this.minLevel,
    required this.stepsShown,
    required this.onPlaced,
    required this.child,
  });

  final StickyStore store;
  final String date;
  final String rowId;
  final int depth;
  final int minLevel;

  /// Whether this row's steps are visible below it.
  final bool stepsShown;
  final void Function(String? parentId) onPlaced;
  final Widget child;

  /// Left edge of the checkbox at [level], from the row's left edge.
  static double checkboxX(int level) => 24 + level * 20.0;

  @override
  State<TreeDropTarget> createState() => _TreeDropTargetState();
}

class _TreeDropTargetState extends State<TreeDropTarget> {
  ({bool above, int level, String? parentId, int index})? _hover;

  ({bool above, int level, String? parentId, int index})? _resolve(
    TreeDrag drag,
  ) {
    if (drag.date != widget.date) return null;
    final box = context.findRenderObject();
    if (box is! RenderBox || !box.hasSize) return null;
    final own = drag.id == widget.rowId;
    final above =
        !own && box.globalToLocal(drag.pointer).dy < box.size.height / 2;
    final level = own
        ? drag.projectedLevel.clamp(0, widget.depth + 1)
        : above
        ? widget.depth
        : drag.projectedLevel.clamp(
            widget.minLevel.clamp(0, widget.depth + 1),
            widget.depth + 1,
          );
    final place = widget.store.dropPlace(
      widget.date,
      drag.id,
      widget.rowId,
      level: level,
      above: above,
      stepsShown: widget.stepsShown,
    );
    if (place == null) return null;
    return (
      above: above,
      level: level,
      parentId: place.parentId,
      index: place.index,
    );
  }

  String _label(String? parentId) {
    if (parentId == null) return tr(context, "Task");
    final parent = widget.store.findTask(widget.date, parentId);
    final name = (parent?.text ?? '').split('\n').first.trim();
    return tr(context, "Step of “{0}”", [
      name.length > 40 ? '${name.substring(0, 39)}…' : name,
    ]);
  }

  void _update(TreeDrag drag) {
    final next = _resolve(drag);
    if (next == null) {
      drag.clear(this);
    } else {
      drag.show(this, _label(next.parentId));
    }
    if (next != _hover) setState(() => _hover = next);
  }

  @override
  Widget build(BuildContext context) => DragTarget<TreeDrag>(
    onWillAcceptWithDetails: (details) => details.data.date == widget.date,
    // Rows drag with pointerDragAnchorStrategy, so the offset is the finger.
    onMove: (details) => _update(details.data..pointer = details.offset),
    onLeave: (drag) {
      if (drag != null) drag.clear(this);
      if (_hover != null) setState(() => _hover = null);
    },
    onAcceptWithDetails: (details) {
      final place = _resolve(details.data..pointer = details.offset);
      details.data.clear(this);
      setState(() => _hover = null);
      if (place == null) return;
      try {
        widget.store.placeTask(
          widget.date,
          details.data.id,
          parentId: place.parentId,
          index: place.index,
        );
        NotebookHaptics.commit();
        widget.onPlaced(place.parentId);
      } catch (error) {
        showError(context, error);
      }
    },
    builder: (context, candidates, rejected) {
      final hover = candidates.isEmpty ? null : _hover;
      return Stack(
        clipBehavior: Clip.none,
        children: [
          widget.child,
          if (hover != null)
            Positioned(
              key: const ValueKey('tree-drop-line'),
              left: TreeDropTarget.checkboxX(hover.level),
              right: 12,
              top: hover.above ? -1.5 : null,
              bottom: hover.above ? null : -1.5,
              child: IgnorePointer(
                child: Row(
                  children: [
                    Container(
                      width: 7,
                      height: 7,
                      decoration: const BoxDecoration(
                        color: amber,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const Expanded(
                      child: SizedBox(
                        height: 3,
                        child: ColoredBox(color: amber),
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      );
    },
  );
}
