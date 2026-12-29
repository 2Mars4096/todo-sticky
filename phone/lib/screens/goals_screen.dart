import '../date_labels.dart';
import '../interface_locale.dart';

import 'package:flutter/material.dart';

import '../app.dart';
import '../models/models.dart';
import '../models/project_overview.dart';
import '../models/workflow.dart';
import '../services/ai_service.dart';
import '../state/sticky_store.dart';
import '../widgets/assignment_entry.dart';
import '../widgets/store_undo.dart';
import 'archive_screen.dart';
import 'goal_plan_screen.dart';

class GoalsScreen extends StatefulWidget {
  final StickyStore store;
  final AiService ai;
  final VoidCallback openFocus;
  final ValueChanged<String> openDay;
  const GoalsScreen({
    super.key,
    required this.store,
    required this.ai,
    required this.openFocus,
    required this.openDay,
  });
  @override
  State<GoalsScreen> createState() => _GoalsScreenState();
}

class _GoalsScreenState extends State<GoalsScreen> {
  bool routines = false;
  int _revision = -1;
  StickyStore? _indexedStore;
  Map<String, ProjectOverview> _projects = {};
  String? _expandedProject;

  String _activityLabel(BuildContext context, ProjectActivity item) {
    final session = item.session;
    if (session != null) {
      final seconds = session.focusedMs! ~/ 1000;
      final duration =
          '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';
      return '${dayLabel(item.day)} · ${tr(context, "Focus")} · $duration';
    }
    return [
      tr(context, "Task date · {0}", [dayLabel(item.day)]),
      if (item.done) tr(context, "Completed"),
      if (item.result != null)
        tr(context, "Shiprite · {0}", [tr(context, item.result!)]),
    ].join(' · ');
  }

  Widget _overview(BuildContext context, GoalItem goal) {
    final store = widget.store;
    if (_indexedStore != store || _revision != store.revision) {
      _indexedStore = store;
      _revision = store.revision;
      _projects = projectOverviews(
        store.goals.targets,
        store.days,
        store.focus.missionHistory,
      );
    }
    final project = _projects[goal.id]!;
    final entry = AssignmentEntry.of(context);
    Widget summary() {
      final next = goal.done ? null : project.next((id) => entry?.labelFor(id));
      final unplanned = goal.done
          ? null
          : project.steps.values.where((step) => !step.scheduled).firstOrNull;
      final tasks = project.tasks.length;
      final steps = project.steps.length;
      final minutes = project.focusedMs ~/ Duration.millisecondsPerMinute;
      final activity = project.recent((id) => entry?.labelFor(id));
      final expanded = _expandedProject == goal.id;
      final stats = [
        if (tasks > 0) '${tr(context, "Tasks")} ${project.completed}/$tasks',
        if (steps > 0)
          tr(context, "{0}/{1} steps done", [
            project.steps.values.where((s) => s.done).length,
            steps,
          ]),
        if (minutes > 0) tr(context, "Focus · {0} min", [minutes]),
      ];
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            stats.isEmpty ? tr(context, "No tasks yet") : stats.join(' · '),
            style: const TextStyle(color: mutedInk, fontSize: 12),
          ),
          if (next != null)
            InkWell(
              onTap: () {
                final dated = next.row;
                if (entry != null && next.state != null) {
                  entry.followUp(context, dated.task.id);
                  return;
                }
                final row = archiveRows(store.days)
                    .where(
                      (r) => r.date == dated.date && r.task.id == dated.task.id,
                    )
                    .firstOrNull;
                if (row != null) {
                  Navigator.push(
                    context,
                    MaterialPageRoute<void>(
                      builder: (_) => TaskReviewScreen(
                        store: store,
                        ai: widget.ai,
                        row: row,
                        openFocus: widget.openFocus,
                      ),
                    ),
                  );
                }
              },
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 44),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    '${tr(context, next.state ?? "Next")} · ${next.row.task.text.trim()}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: ink),
                  ),
                ),
              ),
            )
          else if (unplanned != null)
            Text(
              '${tr(context, "Unscheduled")} · ${unplanned.step.text.trim()}',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          if (activity.isNotEmpty)
            Semantics(
              expanded: expanded,
              button: true,
              child: InkWell(
                onTap: () => setState(
                  () => _expandedProject = expanded ? null : goal.id,
                ),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 44),
                  child: Row(
                    children: [
                      Icon(
                        expanded ? Icons.expand_less : Icons.expand_more,
                        size: 18,
                      ),
                      Flexible(child: Text(tr(context, "Recent activity"))),
                    ],
                  ),
                ),
              ),
            ),
          if (expanded)
            for (final item in activity) ...[
              Text(
                _activityLabel(context, item),
                style: const TextStyle(color: mutedInk, fontSize: 12),
              ),
              Text(item.text, maxLines: 1, overflow: TextOverflow.ellipsis),
              const SizedBox(height: 8),
            ],
        ],
      );
    }

    return entry == null
        ? summary()
        : ListenableBuilder(
            listenable: entry.account,
            builder: (context, _) => summary(),
          );
  }

  final capture = TextEditingController();
  final captureFocus = FocusNode();
  @override
  void dispose() {
    captureFocus.dispose();
    capture.dispose();
    super.dispose();
  }

  List<GoalItem> get items =>
      routines ? widget.store.goals.recurring : widget.store.goals.targets;
  void add() {
    if (capture.text.trim().isEmpty) return;
    items.add(GoalItem(text: capture.text.trim()));
    capture.clear();
    widget.store.changed();
  }

  Future<void> edit(GoalItem item) async {
    final controller = TextEditingController(text: item.text);
    final text = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(
          routines ? tr(context, "Edit routine") : tr(context, "Edit project"),
        ),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLines: null,
          onSubmitted: (text) => Navigator.pop(context, text),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(tr(context, "Cancel")),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text),
            child: Text(tr(context, "Save")),
          ),
        ],
      ),
    );
    if (text?.trim().isNotEmpty == true) {
      item.text = text!.trim();
      widget.store.changed();
    }
    // The route transition can still read this controller for one frame.
    Future<void>.delayed(const Duration(milliseconds: 400), controller.dispose);
  }

  @override
  Widget build(BuildContext context) => StoreUndoOverlay(
    store: widget.store,
    child: Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
          child: SegmentedButton<bool>(
            segments: [
              ButtonSegment(
                value: false,
                icon: Icon(Icons.flag_outlined),
                label: Text(tr(context, "All projects")),
              ),
              ButtonSegment(
                value: true,
                icon: Icon(Icons.repeat_rounded),
                label: Text(tr(context, "Routines")),
              ),
            ],
            selected: {routines},
            onSelectionChanged: (value) =>
                setState(() => routines = value.first),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: TextField(
            controller: capture,
            focusNode: captureFocus,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => add(),
            decoration: InputDecoration(
              hintText: routines
                  ? tr(context, "Add a routine")
                  : tr(context, "Add project"),
              suffixIcon: IconButton(
                tooltip: routines
                    ? tr(context, "Add routine")
                    : tr(context, "Add project"),
                onPressed: add,
                icon: const Icon(Icons.add),
              ),
            ),
          ),
        ),
        if (routines)
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 4, 12, 0),
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: Wrap(
                spacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Tooltip(
                    triggerMode: TooltipTriggerMode.tap,
                    message: tr(context, "Schedules run on this device."),
                    child: const SizedBox.square(
                      dimension: 44,
                      child: Icon(
                        Icons.info_outline_rounded,
                        size: 18,
                        color: mutedInk,
                      ),
                    ),
                  ),
                  if (items.any(
                    (item) =>
                        item.done &&
                        (widget.store.routineSchedules[item.id]?.cadence ??
                                'manual') ==
                            'manual',
                  ))
                    TextButton(
                      onPressed: items.any((g) => g.done)
                          ? () {
                              for (final item in items) {
                                if (widget
                                            .store
                                            .routineSchedules[item.id]
                                            ?.cadence ==
                                        null ||
                                    widget
                                            .store
                                            .routineSchedules[item.id]
                                            ?.cadence ==
                                        'manual') {
                                  item.done = false;
                                }
                              }
                              widget.store.changed();
                            }
                          : null,
                      child: Text(tr(context, "Reset routines")),
                    ),
                ],
              ),
            ),
          ),
        if (routines && widget.store.routineError != null)
          Padding(
            padding: const EdgeInsets.all(16),
            child: Text(
              widget.store.routineError!,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          ),
        Expanded(
          child: items.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Text(
                      routines
                          ? tr(context, "No routines yet")
                          : tr(context, "No projects yet"),
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 18, color: mutedInk),
                    ),
                  ),
                )
              : ReorderableListView.builder(
                  padding: const EdgeInsets.all(12),
                  itemCount: items.length,
                  onReorderItem: (oldIndex, newIndex) {
                    final item = items.removeAt(oldIndex);
                    items.insert(newIndex, item);
                    widget.store.changed();
                  },
                  itemBuilder: (context, index) {
                    final item = items[index];
                    final schedule = routines
                        ? widget.store.routineSchedules[item.id]
                        : null;
                    final scheduled =
                        schedule != null && schedule.cadence != 'manual';
                    return ListTile(
                      key: ValueKey(item.id),
                      titleAlignment: ListTileTitleAlignment.top,
                      leading: !routines
                          ? Icon(
                              item.done
                                  ? Icons.check_circle_outline
                                  : Icons.flag_outlined,
                              color: item.done ? mutedInk : amber,
                            )
                          : scheduled
                          ? const Icon(Icons.repeat_rounded, color: mutedInk)
                          : Checkbox(
                              value: item.done,
                              onChanged: (value) {
                                item.done = value!;
                                widget.store.changed();
                              },
                            ),
                      title: Text(
                        item.text,
                        style: TextStyle(
                          decoration: item.done && !scheduled
                              ? TextDecoration.lineThrough
                              : null,
                          color: item.done && !scheduled ? mutedInk : ink,
                        ),
                      ),
                      subtitle: !routines
                          ? _overview(context, item)
                          : Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                DropdownButton<String>(
                                  isExpanded: true,
                                  value: schedule?.cadence ?? 'manual',
                                  items: [
                                    DropdownMenuItem(
                                      value: 'manual',
                                      child: Text(tr(context, "Manual")),
                                    ),
                                    DropdownMenuItem(
                                      value: 'daily',
                                      child: Text(tr(context, "Daily")),
                                    ),
                                    DropdownMenuItem(
                                      value: 'weekdays',
                                      child: Text(tr(context, "Weekdays")),
                                    ),
                                    DropdownMenuItem(
                                      value: 'weekly',
                                      child: Text(tr(context, "Weekly")),
                                    ),
                                  ],
                                  onChanged: widget.store.routineError != null
                                      ? null
                                      : (value) => widget.store
                                            .configureRoutine(item.id, value!),
                                ),
                                if (scheduled) ...[
                                  Text(
                                    schedule.paused
                                        ? tr(context, "Paused")
                                        : tr(context, "Next {0}", [
                                            dayLabel(
                                              schedule.next(widget.store.today),
                                            ),
                                          ]),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: mutedInk,
                                    ),
                                  ),
                                  Wrap(
                                    spacing: 4,
                                    children: [
                                      TextButton(
                                        onPressed: () =>
                                            widget.store.pauseRoutine(item.id),
                                        child: Text(
                                          schedule.paused
                                              ? tr(context, "Resume")
                                              : tr(context, "Pause"),
                                        ),
                                      ),
                                      if (!schedule.paused)
                                        TextButton(
                                          onPressed: () =>
                                              widget.store.skipRoutine(item.id),
                                          child: Text(tr(context, "Skip next")),
                                        ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                      onTap: () => routines
                          ? edit(item)
                          : Navigator.push(
                              context,
                              MaterialPageRoute<void>(
                                builder: (_) => GoalPlanScreen(
                                  store: widget.store,
                                  ai: widget.ai,
                                  goalId: item.id,
                                  openFocus: widget.openFocus,
                                  openDay: widget.openDay,
                                ),
                              ),
                            ),
                      trailing: !routines
                          ? PopupMenuButton<String>(
                              tooltip: tr(context, "Project actions"),
                              icon: const Icon(Icons.more_horiz),
                              // A closing menu hands focus back to the add
                              // field, whose keyboard would cover the receipt.
                              onOpened: captureFocus.unfocus,
                              onSelected: (value) async {
                                if (value == 'edit') {
                                  await edit(item);
                                  return;
                                }
                                if (value == 'done') {
                                  item.done = !item.done;
                                  widget.store.changed();
                                }
                                if (value == 'delete') {
                                  widget.store.deleteGoal(item.id);
                                }
                              },
                              itemBuilder: (_) => [
                                PopupMenuItem(
                                  value: 'edit',
                                  child: Text(tr(context, "Edit project")),
                                ),
                                PopupMenuItem(
                                  value: 'done',
                                  child: Text(
                                    item.done
                                        ? tr(context, "Reopen project")
                                        : tr(context, "Mark project complete"),
                                  ),
                                ),
                                PopupMenuItem(
                                  value: 'delete',
                                  child: Text(tr(context, "Delete project")),
                                ),
                              ],
                            )
                          : IconButton(
                              tooltip: tr(context, "Delete {0}", [
                                routines ? 'routine' : 'goal',
                              ]),
                              onPressed: () => widget.store.deleteGoal(
                                item.id,
                                routine: routines,
                              ),
                              icon: const Icon(Icons.close, size: 18),
                            ),
                    );
                  },
                ),
        ),
      ],
    ),
  );
}
