import 'package:flutter/material.dart';

import '../interface_locale.dart';
import '../state/sticky_store.dart';
import 'notebook_motion.dart';

/// The store's Undo receipt above a screen's bottom edge, for screens other
/// than Notes (which places its own above the footer).
class StoreUndoOverlay extends StatelessWidget {
  const StoreUndoOverlay({super.key, required this.store, required this.child});

  final StickyStore store;
  final Widget child;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned.fill(child: child),
      Positioned(
        left: 0,
        right: 0,
        bottom: 0,
        child: Center(
          child: RepaintBoundary(
            child: ListenableBuilder(
              listenable: store,
              builder: (context, _) => UndoReceipt(
                label: store.undoLabel,
                serial: store.undoSerial,
                actionLabel: tr(context, "Undo"),
                onAction: store.undo,
              ),
            ),
          ),
        ),
      ),
    ],
  );
}
