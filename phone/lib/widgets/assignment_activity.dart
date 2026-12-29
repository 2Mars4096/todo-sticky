import 'dart:async';

import 'package:flutter/material.dart';

import '../interface_locale.dart';
import '../services/cloud_sync.dart';
import 'assignment_entry.dart';

/// Only active, locally confirmed assignments have a shortcut. Shiprite
/// remains responsible for review, follow-up and permissions.
class AssignmentActivity extends StatelessWidget {
  const AssignmentActivity({super.key});

  @override
  Widget build(BuildContext context) {
    final account = AssignmentEntry.of(context)?.account;
    if (account == null) return const SizedBox.shrink();
    return ListenableBuilder(
      listenable: account,
      builder: (context, _) {
        final scope = account.assignmentScope;
        if (scope == null) return const SizedBox.shrink();
        return _ActivityList(key: ValueKey(scope), account: account);
      },
    );
  }
}

class _ActivityList extends StatefulWidget {
  const _ActivityList({super.key, required this.account});
  final CloudSyncController account;
  @override
  State<_ActivityList> createState() => _ActivityListState();
}

class _ActivityListState extends State<_ActivityList>
    with WidgetsBindingObserver {
  Timer? timer;
  int cursor = 0;
  bool busy = false;
  final stale = <String>{};
  CloudSyncController get account => widget.account;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    timer?.cancel();
    if (!TickerMode.valuesOf(context).enabled ||
        ModalRoute.isCurrentOf(context) == false) {
      return;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => check());
    timer = Timer.periodic(const Duration(seconds: 30), (_) => check());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) check();
  }

  // Bound traffic even for large notebooks. Rotate through pending receipts
  // without making edits, sync, or the first frame wait for Shiprite.
  Future<void> check() async {
    if (busy ||
        !mounted ||
        timer?.isActive != true ||
        WidgetsBinding.instance.lifecycleState != AppLifecycleState.resumed) {
      return;
    }
    final ids = rows.map((r) => r.id).toList();
    if (ids.isEmpty) return;
    busy = true;
    try {
      for (var i = 0; i < ids.length && i < 6; i++) {
        if (!mounted || timer?.isActive != true) return;
        final id = ids[cursor++ % ids.length];
        try {
          await account.refreshAssignment(id);
          if (mounted && stale.remove(id)) setState(() {});
        } catch (_) {
          if (mounted && stale.add(id)) setState(() {});
        }
      }
    } finally {
      busy = false;
    }
  }

  Future<void> open(String id) async {
    final assignment = account.pendingAssignment(id);
    if (assignment == null) return;
    try {
      if (await account.openBrowser(assignment.url)) return;
    } catch (_) {
      // Keep external launch failures local to this shortcut.
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(tr(context, 'Could not open Shiprite.'))),
      );
    }
  }

  int revision = -1;
  final rows = <({String id, String label, String text})>[];

  void loadRows() {
    if (revision == account.store.revision) return;
    revision = account.store.revision;
    rows.clear();
    final pending = account.pendingAssignmentIds.toSet();
    if (pending.isEmpty) return;
    // Newest occurrence wins when a moved task still has an older copy.
    final dates = account.store.days.keys.toList()
      ..sort((a, b) => b.compareTo(a));
    for (final date in dates) {
      for (final task in account.store.days[date]!.expand(
        (root) => root.flattened,
      )) {
        if (!pending.remove(task.id)) continue;
        final label = account.assignmentOf(task.id)!.label;
        rows.add((id: task.id, label: label, text: task.text));
      }
      if (pending.isEmpty) break;
    }
    rows.sort(
      (a, b) => order.indexOf(a.label).compareTo(order.indexOf(b.label)),
    );
  }

  static const order = ['Awaiting review', 'In progress', 'Ready to start'];

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: account.store,
    builder: (context, _) {
      loadRows();
      if (rows.isEmpty) return const SizedBox.shrink();
      Widget item(int index) {
        final row = rows[index];
        final status = tr(context, row.label);
        return ListTile(
          dense: true,
          title: Text(row.text, maxLines: 1, overflow: TextOverflow.ellipsis),
          subtitle: Text(
            stale.contains(row.id)
                ? tr(context, 'Last known: {0}{1}', [status, ''])
                : tr(context, 'Shiprite · {0}', [status]),
          ),
          trailing: Tooltip(
            message: tr(context, 'Open in Shiprite'),
            child: const Icon(Icons.open_in_new, size: 18),
          ),
          onTap: () => open(row.id),
        );
      }

      if (rows.length == 1) return item(0);
      final counts = [
        for (final label in order)
          if (rows.any((r) => r.label == label))
            '${tr(context, label)} ${rows.where((r) => r.label == label).length}',
      ];
      return ExpansionTile(
        title: Text(
          tr(context, 'Shiprite · {0}', [
            rows.any((r) => stale.contains(r.id))
                ? tr(context, 'Last known: {0}{1}', [counts.join(' · '), ''])
                : counts.join(' · '),
          ]),
        ),
        children: [for (var i = 0; i < rows.length; i++) item(i)],
      );
    },
  );
}
