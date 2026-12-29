import 'dart:async';

import 'package:flutter/material.dart';

import '../interface_locale.dart';
import '../services/cloud_sync.dart';
import 'assignment_entry.dart';

/// Only active, confirmed assignments have a shortcut. Shiprite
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
  bool discover = true;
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
    busy = true;
    try {
      var confirmed = <String>{};
      if (discover) {
        try {
          confirmed = await account.discoverAssignments();
        } on CloudFailure catch (error) {
          // Older hosts may parse "receipts" as an assignment UUID.
          if (const {404, 405, 422}.contains(error.status)) discover = false;
        } catch (_) {
          // Individual checks still work if the list endpoint is unavailable.
        }
      }
      if (!mounted || timer?.isActive != true) return;
      if (stale.any(confirmed.contains)) {
        setState(() => stale.removeAll(confirmed));
      }
      final ids = rows
          .map((r) => r.id)
          .where((id) => !confirmed.contains(id))
          .toList();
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
      final entry = AssignmentEntry.of(context);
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
          trailing: ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: MediaQuery.sizeOf(context).width * .3,
            ),
            child: Tooltip(
              message: tr(context, 'Open in Shiprite'),
              child: Text(
                row.label == 'Awaiting review'
                    ? tr(context, 'Review')
                    : tr(context, 'Follow up'),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ),
          onTap: () => entry?.followUp(context, row.id),
        );
      }

      if (rows.length == 1) return item(0);
      return Column(
        children: [
          item(0),
          ExpansionTile(
            dense: true,
            title: Text(tr(context, 'Show more ({0})', [rows.length - 1])),
            children: [for (var i = 1; i < rows.length; i++) item(i)],
          ),
        ],
      );
    },
  );
}
