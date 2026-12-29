import '../date_labels.dart';
import '../interface_locale.dart';

import 'dart:convert';

import 'package:flutter/material.dart';

import '../app.dart';
import '../models/goal_progress.dart';
import '../models/models.dart';
import '../models/workflow.dart';
import '../services/ai_service.dart';
import '../state/sticky_store.dart';
import '../widgets/store_undo.dart';
import 'archive_screen.dart';
import 'ideas_screen.dart';
import 'project_schedule_screen.dart';

class GoalPlanScreen extends StatefulWidget {
  final StickyStore store;
  final AiService ai;
  final String goalId;
  final VoidCallback openFocus;
  final ValueChanged<String>? openDay;

  const GoalPlanScreen({
    super.key,
    required this.store,
    required this.ai,
    required this.goalId,
    required this.openFocus,
    this.openDay,
  });

  @override
  State<GoalPlanScreen> createState() => _GoalPlanScreenState();
}

class _GoalPlanScreenState extends State<GoalPlanScreen> {
  final capture = TextEditingController();
  final selected = <String>{};
  late String date = widget.store.today;
  bool generating = false;

  @override
  void dispose() {
    capture.dispose();
    super.dispose();
  }

  String dayLabel(String value) => value == widget.store.today
      ? tr(context, "Today")
      : weekdayDayLabel(value);

  void addSteps(List<String> steps, {String? fingerprint}) {
    final before =
        widget.store
            .findGoal(widget.goalId)
            ?.plan
            .map((step) => step.id)
            .toSet() ??
        <String>{};
    widget.store.addGoalSteps(widget.goalId, steps, fingerprint: fingerprint);
    final goal = widget.store.findGoal(widget.goalId);
    setState(() {
      selected.addAll(
        goal?.plan
                .where((step) => !before.contains(step.id))
                .map((step) => step.id) ??
            <String>[],
      );
    });
  }

  void add() {
    if (capture.text.trim().isEmpty) return;
    try {
      addSteps([capture.text]);
      capture.clear();
    } catch (error) {
      showError(context, error);
    }
  }

  Future<void> generate(GoalItem goal) async {
    final snapshot = GoalItem.fromJson(goal.toJson());
    final fingerprint = jsonEncode(snapshot.toJson());
    setState(() => generating = true);
    try {
      final steps = await widget.ai.planGoal(
        widget.store.preferences,
        snapshot,
      );
      if (!mounted) return;
      final current = widget.store.findGoal(widget.goalId);
      if (current == null || jsonEncode(current.toJson()) != fingerprint) {
        throw StateError(ui("This goal changed. Generate a fresh plan."));
      }
      setState(() => generating = false);
      final accepted = await showNoteSheet<List<String>>(
        context,
        _GoalPlanProposal(steps: steps),
      );
      if (!mounted || accepted == null || accepted.isEmpty) return;
      addSteps(accepted, fingerprint: fingerprint);
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => generating = false);
    }
  }

  Future<void> chooseDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: parseDate(date),
      firstDate: DateTime(1970),
      lastDate: DateTime(2100),
    );
    if (picked != null && mounted) setState(() => date = dateKey(picked));
  }

  void schedule() {
    try {
      final count = widget.store.scheduleGoalSteps(
        widget.goalId,
        selected,
        date,
      );
      setState(selected.clear);
      if (count == 0) return;
      final targetDate = date;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            tr(context, "Tasks added to {0}: {1}", [
              dayLabel(targetDate),
              count,
            ]),
          ),
          action: widget.openDay == null
              ? null
              : SnackBarAction(
                  label: tr(context, "Open day"),
                  onPressed: () => widget.openDay!(targetDate),
                ),
        ),
      );
    } catch (error) {
      showError(context, error);
    }
  }

  Future<void> editStep(GoalPlanStep step) async {
    final controller = TextEditingController(text: step.text);
    final text = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(tr(context, "Edit step")),
        content: TextField(
          controller: controller,
          autofocus: true,
          minLines: 1,
          maxLines: 6,
          decoration: InputDecoration(labelText: tr(context, "Step")),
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
    Future<void>.delayed(const Duration(milliseconds: 400), controller.dispose);
    if (!mounted || text == null) return;
    try {
      widget.store.updateGoalStep(widget.goalId, step.id, text);
    } catch (error) {
      showError(context, error);
    }
  }

  void removeStep(GoalStepProgress progress) {
    try {
      widget.store.removeGoalStep(widget.goalId, progress.step.id);
      setState(() => selected.remove(progress.step.id));
    } catch (error) {
      showError(context, error);
    }
  }

  Future<void> openStep(GoalStepProgress progress) async {
    final matches = widget.store.goalStepTasks(widget.goalId, progress.step.id);
    if (matches.isEmpty) return;
    DatedTask? dated = matches.first;
    if (matches.length > 1) {
      dated = await showNoteSheet<DatedTask>(
        context,
        ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 24),
          children: [
            for (final match in matches)
              ListTile(
                title: Text(match.task.text),
                subtitle: Text(
                  '${dayLabel(match.date)} · ${statusText(match.task.status)}',
                ),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.pop(context, match),
              ),
          ],
        ),
      );
    }
    if (!mounted || dated == null) return;
    final row = archiveRows(widget.store.days)
        .where((row) => row.date == dated!.date && row.task.id == dated.task.id)
        .firstOrNull;
    if (row == null) return;
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => TaskReviewScreen(
          store: widget.store,
          ai: widget.ai,
          row: row,
          openFocus: widget.openFocus,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.store,
    builder: (context, _) {
      final goal = widget.store.findGoal(widget.goalId);
      final progress = goal == null ? null : widget.store.goalProgress(goal);
      final available =
          progress?.steps
              .where((step) => !step.scheduled)
              .map((step) => step.step.id)
              .toSet() ??
          <String>{};
      selected.retainAll(available);
      final allSelected =
          available.isNotEmpty && selected.containsAll(available);
      return Scaffold(
        appBar: AppBar(
          title: Text(tr(context, "Project tasks")),
          actions: [
            if (goal != null &&
                !goal.done &&
                RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(goal.id))
              IconButton(
                tooltip: tr(context, 'Ideas'),
                icon: Badge(
                  isLabelVisible: widget.store.ideas.any(
                    (idea) => idea.goalId == goal.id,
                  ),
                  child: const Icon(Icons.lightbulb_outline),
                ),
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => IdeasScreen(
                      store: widget.store,
                      capture: capture,
                      goalId: goal.id,
                    ),
                  ),
                ),
              ),
            if (goal != null)
              IconButton(
                tooltip: tr(context, "Goal progress"),
                icon: const Icon(Icons.bar_chart_outlined),
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => ArchiveScreen(
                      store: widget.store,
                      ai: widget.ai,
                      openFocus: widget.openFocus,
                      progress: true,
                      initialGoalId: goal.id,
                    ),
                  ),
                ),
              ),
          ],
        ),
        body: StoreUndoOverlay(
          store: widget.store,
          child: SafeArea(
            child: goal == null
                ? Center(child: Text(tr(context, "This goal was removed.")))
                : Column(
                    children: [
                      if (widget.store.saveError != null)
                        MaterialBanner(
                          content: Text(widget.store.saveError!),
                          actions: [
                            TextButton(
                              onPressed: widget.store.retrySave,
                              child: Text(tr(context, "Retry save")),
                            ),
                          ],
                        ),
                      Expanded(
                        child: ListView(
                          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
                          children: [
                            Text(
                              goal.text,
                              style: Theme.of(context).textTheme.bodyLarge,
                            ),
                            if (!goal.done)
                              Align(
                                alignment: Alignment.centerLeft,
                                child: TextButton.icon(
                                  icon: const Icon(
                                    Icons.date_range_outlined,
                                    size: 18,
                                  ),
                                  label: Text(tr(context, "Plan across days")),
                                  onPressed: () => Navigator.push(
                                    context,
                                    MaterialPageRoute<void>(
                                      builder: (_) => ProjectScheduleScreen(
                                        store: widget.store,
                                        ai: widget.ai,
                                        goalId: goal.id,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            if (widget.store.tasksForGoal(goal.id).isNotEmpty)
                              TextButton.icon(
                                icon: const Icon(Icons.checklist, size: 18),
                                label: Text(
                                  tr(context, "{0} linked tasks", [
                                    widget.store.tasksForGoal(goal.id).length,
                                  ]),
                                ),
                                onPressed: () => Navigator.push(
                                  context,
                                  MaterialPageRoute<void>(
                                    builder: (_) => ArchiveScreen(
                                      store: widget.store,
                                      ai: widget.ai,
                                      openFocus: widget.openFocus,
                                      initialGoalId: goal.id,
                                    ),
                                  ),
                                ),
                              ),
                            if (progress!.total > 0) ...[
                              const SizedBox(height: 12),
                              Semantics(
                                label: tr(
                                  context,
                                  "{0} of {1} plan steps completed",
                                  [progress.completed, progress.total],
                                ),
                                child: LinearProgressIndicator(
                                  value: progress.fraction,
                                ),
                              ),
                              const SizedBox(height: 8),
                            ],
                            Wrap(
                              alignment: WrapAlignment.spaceBetween,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              spacing: 12,
                              runSpacing: 4,
                              children: [
                                if (goal.done || progress.total > 0)
                                  Text(
                                    goal.done
                                        ? tr(context, "Goal complete")
                                        : progress.total == 0
                                        ? ''
                                        : tr(context, "{0}/{1} completed", [
                                            progress.completed,
                                            progress.total,
                                          ]),
                                    style: const TextStyle(color: mutedInk),
                                  ),
                                if (goal.done)
                                  TextButton(
                                    onPressed: () {
                                      goal.done = false;
                                      widget.store.changed();
                                    },
                                    child: Text(tr(context, "Reopen goal")),
                                  )
                                else
                                  TextButton.icon(
                                    onPressed: generating
                                        ? null
                                        : () => generate(goal),
                                    icon: generating
                                        ? const SizedBox(
                                            width: 18,
                                            height: 18,
                                            child: CircularProgressIndicator(
                                              strokeWidth: 2,
                                            ),
                                          )
                                        : const Icon(
                                            Icons.auto_awesome_outlined,
                                            size: 18,
                                          ),
                                    label: Text(
                                      generating
                                          ? tr(context, "Generating…")
                                          : tr(context, "Suggest steps"),
                                    ),
                                  ),
                              ],
                            ),
                            if (!goal.done)
                              TextField(
                                controller: capture,
                                minLines: 1,
                                maxLines: 3,
                                textInputAction: TextInputAction.newline,
                                keyboardType: TextInputType.multiline,
                                decoration: InputDecoration(
                                  labelText: tr(context, "Add a step"),
                                  suffixIcon: IconButton(
                                    tooltip: tr(context, "Add plan step"),
                                    onPressed: add,
                                    icon: const Icon(Icons.add),
                                  ),
                                ),
                              ),
                            if (available.length > 1 && !goal.done)
                              Align(
                                alignment: Alignment.centerRight,
                                child: TextButton(
                                  onPressed: () => setState(() {
                                    if (allSelected) {
                                      selected.clear();
                                    } else {
                                      selected.addAll(available);
                                    }
                                  }),
                                  child: Text(
                                    allSelected
                                        ? tr(context, "Clear selection")
                                        : tr(context, "Select all"),
                                  ),
                                ),
                              )
                            else
                              const SizedBox(height: 12),
                            for (final step in progress.steps)
                              _stepRow(goal, step),
                          ],
                        ),
                      ),
                      if (!goal.done && available.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.fromLTRB(12, 8, 20, 12),
                          child: Row(
                            children: [
                              IconButton(
                                tooltip: tr(context, "Choose task date"),
                                onPressed: chooseDate,
                                icon: const Icon(Icons.calendar_month_outlined),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: FilledButton.icon(
                                  onPressed: selected.isEmpty ? null : schedule,
                                  icon: const Icon(Icons.add_task, size: 18),
                                  label: Text(
                                    selected.isEmpty
                                        ? tr(context, "Add to {0}", [
                                            dayLabel(date),
                                          ])
                                        : tr(context, "Add to {0} ({1})", [
                                            dayLabel(date),
                                            selected.length,
                                          ]),
                                    textAlign: TextAlign.center,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
          ),
        ),
      );
    },
  );

  Widget _stepRow(GoalItem goal, GoalStepProgress progress) {
    final step = progress.step;
    final dates = progress.tasks.map((task) => task.date).toSet();
    final state = progress.done
        ? tr(context, "Step completed")
        : progress.stopped
        ? tr(context, "Step stopped")
        : tr(context, "Step scheduled");
    return ListTile(
      key: ValueKey('goal-step-${step.id}'),
      contentPadding: EdgeInsets.zero,
      leading: progress.scheduled
          ? Icon(
              progress.done
                  ? Icons.check_circle_outline
                  : progress.stopped
                  ? Icons.stop_circle_outlined
                  : Icons.event_outlined,
              color: progress.done ? amber : mutedInk,
            )
          : Checkbox(
              value: selected.contains(step.id),
              semanticLabel: tr(context, "Schedule {0}", [step.text]),
              onChanged: goal.done
                  ? null
                  : (value) => setState(() {
                      value == true
                          ? selected.add(step.id)
                          : selected.remove(step.id);
                    }),
            ),
      title: Text(
        progress.tasks.length == 1
            ? progress.tasks.single.task.text
            : step.text,
      ),
      subtitle: progress.scheduled
          ? Text(
              '${dates.length == 1 ? dayLabel(dates.single) : tr(context, "Dates: {0}", [dates.length])} · $state',
              style: const TextStyle(color: mutedInk, fontSize: 12),
            )
          : null,
      onTap: progress.scheduled
          ? () => openStep(progress)
          : goal.done
          ? null
          : () => setState(() {
              selected.contains(step.id)
                  ? selected.remove(step.id)
                  : selected.add(step.id);
            }),
      trailing: goal.done
          ? (progress.scheduled
                ? const Icon(Icons.chevron_right, size: 18)
                : null)
          : PopupMenuButton<String>(
              tooltip: tr(context, "Plan step actions"),
              icon: const Icon(Icons.more_horiz),
              onSelected: (action) {
                if (action == 'edit') editStep(step);
                if (action == 'open') openStep(progress);
                if (action == 'remove') removeStep(progress);
              },
              itemBuilder: (_) => [
                PopupMenuItem(
                  value: progress.scheduled ? 'open' : 'edit',
                  child: Text(
                    progress.scheduled
                        ? tr(context, "Open daily task")
                        : tr(context, "Edit step"),
                  ),
                ),
                PopupMenuItem(
                  value: 'remove',
                  child: Text(tr(context, "Remove from plan")),
                ),
              ],
            ),
    );
  }
}

class _GoalPlanProposal extends StatefulWidget {
  final List<String> steps;
  const _GoalPlanProposal({required this.steps});
  @override
  State<_GoalPlanProposal> createState() => _GoalPlanProposalState();
}

class _GoalPlanProposalState extends State<_GoalPlanProposal> {
  late final controllers = widget.steps
      .map((text) => TextEditingController(text: text))
      .toList();
  late final included = List<bool>.filled(widget.steps.length, true);

  @override
  void dispose() {
    for (final controller in controllers) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    height: MediaQuery.sizeOf(context).height * .8,
    child: Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
          child: Align(
            alignment: Alignment.centerLeft,
            child: Text(
              tr(context, "Review plan"),
              style: Theme.of(context).textTheme.titleLarge,
            ),
          ),
        ),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            itemCount: controllers.length,
            itemBuilder: (context, index) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Checkbox(
                    value: included[index],
                    semanticLabel: tr(context, "Include step {0}", [index + 1]),
                    onChanged: (value) =>
                        setState(() => included[index] = value!),
                  ),
                  Expanded(
                    child: TextField(
                      controller: controllers[index],
                      minLines: 1,
                      maxLines: 5,
                      decoration: InputDecoration(
                        labelText: tr(context, "Step {0}", [index + 1]),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
          child: Wrap(
            alignment: WrapAlignment.end,
            spacing: 12,
            runSpacing: 8,
            children: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: Text(tr(context, "Discard")),
              ),
              FilledButton(
                onPressed: !included.any((value) => value)
                    ? null
                    : () {
                        final result = [
                          for (var i = 0; i < controllers.length; i++)
                            if (included[i] &&
                                controllers[i].text.trim().isNotEmpty)
                              controllers[i].text.trim(),
                        ];
                        if (result.isNotEmpty) Navigator.pop(context, result);
                      },
                child: Text(tr(context, "Add steps")),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}
