import '../date_labels.dart';
import '../interface_locale.dart';
import '../suite_destination_label.dart';

import 'package:flutter/material.dart';

import '../app.dart' show mutedInk;
import '../models/models.dart';
import '../models/workflow.dart';
import '../services/cloud_sync.dart';
import 'task_brief.dart' show briefGapLabel;

class WorkspaceAssignments extends StatefulWidget {
  final CloudSyncController account;
  final String? initialTask;
  const WorkspaceAssignments({
    super.key,
    required this.account,
    this.initialTask,
  });
  @override
  State<WorkspaceAssignments> createState() => _WorkspaceAssignmentsState();
}

class _WorkspaceAssignmentsState extends State<WorkspaceAssignments> {
  final member = TextEditingController();
  Map<String, String> workspaces = {};
  String taskKey = '', notice = '';
  bool busy = false, loaded = false;
  ({String label, int revision, Uri url})? receipt;
  @override
  void dispose() {
    member.dispose();
    super.dispose();
  }

  Future<void> run(Future<void> Function() action) async {
    if (busy) return;
    setState(() {
      busy = true;
      notice = '';
    });
    try {
      await action();
    } catch (e) {
      if (mounted) notice = e is StateError ? e.message : e.toString();
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  void initState() {
    super.initState();
    if (widget.initialTask != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) refresh();
      });
    }
  }

  /// A task assigned before opens with the recipient it was sent to, so Check
  /// status finds it.
  void _restoreRecipient() {
    final at = taskKey.indexOf(':');
    final saved = at < 0
        ? null
        : widget.account.assignmentOf(taskKey.substring(at + 1));
    if (saved != null && saved.workspace == widget.account.selectedWorkspace) {
      member.text = saved.assignee;
    }
  }

  Future<void> refresh() => run(() async {
    loaded = false;
    receipt = null;
    member.clear();
    taskKey = widget.initialTask ?? '';
    workspaces = {};
    workspaces = await widget.account.editorWorkspaces();
    final keys = archiveRows(widget.account.store.days)
        .map((item) => '${item.date}:${item.task.id}')
        .toList();
    if (widget.initialTask == null && keys.length == 1) taskKey = keys.single;
    _restoreRecipient();
    loaded = true;
  });

  @override
  Widget build(BuildContext context) {
    final account = widget.account;
    String selected;
    try {
      selected = account.selectedWorkspace;
    } on StateError {
      return ListTile(
        title: Text(tr(context, "Invalid workspace selection")),
        trailing: TextButton(
          onPressed: busy ? null : () => run(() => account.chooseWorkspace('')),
          child: Text(tr(context, "Clear selection")),
        ),
      );
    }
    final tasks = <String, DatedTask>{
      for (final item in archiveRows(account.store.days))
        '${item.date}:${item.task.id}': DatedTask(item.date, item.task),
    };
    final row = tasks[taskKey];
    // Advisory: a task with a brief names what it still needs where the
    // button sits. Assign enables exactly as before.
    final missing =
        row == null || !account.briefsAllowed || row.task.finish?.brief == null
        ? null
        : briefGap(
            row.task,
            destination: workspaces.containsKey(selected),
            lookup: account.store.taskById,
          );
    final quiet = Theme.of(context).textTheme.bodyMedium
        ?.copyWith(color: mutedInk);
    Future<void> send(bool statusOnly) => run(() async {
      if (row == null) return;
      receipt = null;
      await account.store.flush();
      final result = await account.assignTask(
        row,
        member.text,
        statusOnly: statusOnly,
      );
      if (mounted && account.selectedWorkspace == selected) receipt = result;
    });
    return ExpansionTile(
      initiallyExpanded: widget.initialTask != null,
      title: Text(tr(context, "Assign in Shiprite")),
      subtitle: Text(
        workspaces[selected] ??
            (selected.isEmpty ? tr(context, "Personal notebook") : selected),
      ),
      childrenPadding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
      expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
      onExpansionChanged: (open) {
        if (open) refresh();
      },
      children: [
        if (workspaces.isNotEmpty || selected.isNotEmpty)
          DropdownButtonFormField<String>(
            decoration: InputDecoration(
              labelText: tr(context, "Workspace for assignments and AI usage"),
            ),
            isExpanded: true,
            initialValue: selected,
            items: [
              DropdownMenuItem(
                value: '',
                child: Text(tr(context, "Personal account")),
              ),
              if (selected.isNotEmpty && !workspaces.containsKey(selected))
                DropdownMenuItem(
                  value: selected,
                  enabled: false,
                  child: Text(tr(context, "{0} (check access)", [selected])),
                ),
              for (final item in workspaces.entries)
                DropdownMenuItem(
                  value: item.key,
                  child: Text(item.value, overflow: TextOverflow.ellipsis),
                ),
            ],
            onChanged: busy
                ? null
                : (id) {
                    if (id != null) {
                      run(() async {
                        await account.chooseWorkspace(id);
                        member.clear();
                        taskKey =
                            widget.initialTask ??
                            (tasks.length == 1 ? tasks.keys.single : '');
                        receipt = null;
                      });
                    }
                  },
          ),
        if (loaded &&
            missing?.gap == BriefGap.destination &&
            workspaces.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Semantics(
              liveRegion: true,
              child: Text(tr(context, "Choose a destination"), style: quiet),
            ),
          ),
        if (loaded && workspaces.isEmpty)
          Text(
            tr(
              context,
              "You need editor access to a workspace to assign tasks.",
            ),
          ),
        if (loaded && workspaces.containsKey(selected) && tasks.isEmpty)
          Text(tr(context, "Add a task to your notebook to assign it.")),
        if (workspaces.containsKey(selected) && tasks.isNotEmpty) ...[
          const SizedBox(height: 12),
          if (tasks.length > 1 || row == null)
            DropdownButtonFormField<String>(
              key: ValueKey(selected),
              decoration: InputDecoration(
                labelText: tr(context, "Task and steps"),
              ),
              isExpanded: true,
              initialValue: row == null ? null : taskKey,
              hint: Text(tr(context, "Choose task")),
              items: [
                for (final item in tasks.entries)
                  DropdownMenuItem(
                    value: item.key,
                    child: Text(
                      '${dayLabel(item.value.date)} · ${item.value.task.text}',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
              onChanged: busy
                  ? null
                  : (key) => setState(() {
                      taskKey = key ?? '';
                      _restoreRecipient();
                      receipt = null;
                      notice = '';
                    }),
            ),
          const SizedBox(height: 12),
          if (row != null) ...[
            Text(row.task.text),
            if (row.task.subtasks.isNotEmpty)
              ExpansionTile(
                title: Text(tr(context, "Included steps")),
                children: [
                  for (final item in archiveRows({row.date: row.task.subtasks}))
                    ListTile(dense: true, title: Text(item.task.text)),
                ],
              ),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Text(
                tr(context, "Visible to members of {0}. {1}", [
                  workspaces[selected],
                  member.text.trim().isEmpty
                      ? tr(context, "Any editor can start this assignment.")
                      : tr(context, "The recipient needs editor access."),
                ]),
              ),
            ),
          ],
          TextField(
            controller: member,
            onChanged: (_) => setState(() {
              receipt = null;
              notice = '';
            }),
            enabled: !busy,
            maxLength: 128,
            decoration: InputDecoration(
              labelText: tr(context, "Assignee UID (optional)"),
            ),
          ),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              FilledButton(
                onPressed: busy || row == null ? null : () => send(false),
                child: Text(tr(context, "Assign in Shiprite")),
              ),
              TextButton(
                onPressed: busy || row == null ? null : () => send(true),
                child: Text(tr(context, "Check status")),
              ),
            ],
          ),
          if (missing != null && missing.gap != BriefGap.destination)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Semantics(
                liveRegion: true,
                child: Text(
                  briefGapLabel(context, missing),
                  style: quiet,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
          if (receipt case final confirmed?) ...[
            Semantics(
              liveRegion: true,
              child: Text(
                tr(context, "{0} · Revision {1}", [
                  tr(context, confirmed.label),
                  confirmed.revision,
                ]),
              ),
            ),
            TextButton(
              onPressed: busy
                  ? null
                  : () => run(() async {
                      if (!await account.openBrowser(confirmed.url)) {
                        throw StateError(ui("Could not open Shiprite."));
                      }
                    }),
              child: SuiteDestinationLabel(
                product: 'shiprite',
                label: tr(context, "Open in Shiprite"),
              ),
            ),
          ],
        ],
        TextButton(
          onPressed: busy ? null : refresh,
          child: Text(tr(context, "Refresh workspaces")),
        ),
        if (notice.isNotEmpty) Semantics(liveRegion: true, child: Text(notice)),
      ],
    );
  }
}
