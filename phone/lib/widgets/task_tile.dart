import '../date_labels.dart';
import '../interface_locale.dart';
import '../services/sync_display.dart';

import 'dart:async';
import 'dart:math' as math;

import 'assignment_entry.dart';
import 'mynit_citation.dart';

import 'package:flutter/material.dart';
import 'package:flutter/gestures.dart' show kDoubleTapTimeout;
import 'package:flutter/services.dart';
import 'package:flutter/semantics.dart';

import '../app.dart';
import 'notebook_motion.dart';
import 'task_brief.dart';
import 'task_grip.dart';
import 'tree_drag.dart';
import 'notebook_capture_field.dart';
import '../services/files.dart' show formatChecklist, splitMermaid;
import '../models/models.dart';
import '../models/workflow.dart';
import '../state/sticky_store.dart';
import '../services/ai_service.dart';
import '../screens/goal_plan_screen.dart';

class TaskTile extends StatefulWidget {
  final StickyStore store;
  final AiService ai;
  final String date;
  final Task task;
  final VoidCallback openFocus;
  final bool showDate;
  final int depth;
  final double leadingInset;
  final String? parentId;
  final int? reorderIndex;
  final Widget? dragHandle;
  final String? revealId;
  final Map? linkedCitation;
  final bool fresh;

  /// Level of the row shown after this row and its steps; dropping below
  /// this row can move out no further than that.
  final int nextDepth;
  const TaskTile({
    super.key,
    required this.store,
    required this.ai,
    required this.date,
    required this.task,
    required this.openFocus,
    this.showDate = false,
    this.depth = 0,
    this.leadingInset = 12,
    this.parentId,
    this.reorderIndex,
    this.dragHandle,
    this.revealId,
    this.linkedCitation,
    this.fresh = false,
    this.nextDepth = 0,
  });
  @override
  State<TaskTile> createState() => _TaskTileState();
}

class _TaskTileState extends State<TaskTile> {
  bool expanded = false;
  TreeDrag? _treeDrag;
  bool animateDisclosure = false;
  bool fullText = false;

  void toggleDisclosure() {
    final pressed = HardwareKeyboard.instance.logicalKeysPressed;
    final keyboardActivation =
        pressed.contains(LogicalKeyboardKey.enter) ||
        pressed.contains(LogicalKeyboardKey.numpadEnter) ||
        pressed.contains(LogicalKeyboardKey.space);
    setState(() {
      animateDisclosure = !keyboardActivation;
      expanded = !expanded;
    });
  }

  Timer? _doubleTapWindow;

  /// A tap opens or closes the row at once; a second tap soon after edits.
  /// (An onDoubleTap handler would hold every single tap for the timeout.)
  void tapTitle(Task task) {
    if (_doubleTapWindow?.isActive ?? false) {
      _doubleTapWindow!.cancel();
      toggleDisclosure(); // The first tap's change is undone under the editor.
      editTask(context, widget.store, widget.ai, widget.date, task);
      return;
    }
    _doubleTapWindow = Timer(kDoubleTapTimeout, () {});
    toggleDisclosure();
  }

  @override
  void initState() {
    super.initState();
    expanded =
        widget.revealId != null && widget.task.find(widget.revealId!) != null;
  }

  bool adding = false;
  bool get busy => widget.store.breakingDown(widget.date, widget.task.id);
  final step = TextEditingController();
  final stepFocus = FocusNode();
  @override
  void dispose() {
    stepFocus.dispose();
    step.dispose();
    _levelDrag.dispose();
    _doubleTapWindow?.cancel();
    super.dispose();
  }

  /// Asks for steps through the store, which adds them with Undo even if
  /// this row is gone by then.
  void suggest() {
    setState(() {
      animateDisclosure = false;
      expanded = true;
    });
    widget.store.suggestSteps(
      widget.date,
      widget.task.id,
      (original, onSteps) async => (await widget.ai.breakdown(
        widget.store.preferences,
        original,
        onSteps: onSteps,
      )).steps,
    );
  }

  /// Ticking completes at once, outcome or not; the Undo receipt takes it
  /// back. Revise is Edit, and Stop task is in the row's menu.
  void finish() {
    final task = widget.task;
    NotebookHaptics.tick();
    widget.store.updateTask(
      widget.date,
      task.id,
      status: task.closed ? TaskStatus.todo : TaskStatus.done,
    );
  }

  void addStep() {
    try {
      widget.store.addTask(
        step.text,
        date: widget.date,
        parentId: widget.task.id,
      );
      step.clear();
      stepFocus.requestFocus();
    } catch (e) {
      showError(context, e);
    }
  }

  Future<void> move() async {
    final destination = widget.store.carryDestination(widget.date);
    final selected = await showNoteSheet<String>(
      context,
      Padding(
        padding: const EdgeInsets.fromLTRB(12, 0, 12, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.arrow_forward_rounded),
              title: Text(
                destination == widget.store.today
                    ? tr(context, "Move to today")
                    : tr(context, "Move to {0}", [
                        weekdayDayLabel(destination),
                      ]),
              ),
              onTap: () => Navigator.pop(context, destination),
            ),
            ListTile(
              leading: const Icon(Icons.calendar_month_outlined),
              title: Text(tr(context, "Choose another date")),
              onTap: () async {
                final picked = await showDatePicker(
                  context: context,
                  initialDate: parseDate(destination),
                  firstDate: DateTime(1970),
                  lastDate: DateTime(2100),
                );
                if (mounted && picked != null) {
                  Navigator.pop(context, dateKey(picked));
                }
              },
            ),
          ],
        ),
      ),
    );
    if (selected != null) {
      try {
        widget.store.moveTask(widget.date, widget.task.id, selected);
      } catch (e) {
        if (mounted) showError(context, e);
      }
    }
  }

  Future<void> assignProject() async {
    final goals = widget.store.goals.targets
        .where((goal) => !goal.done)
        .toList();
    if (goals.isEmpty) {
      showError(context, ui('Add a project under Goals first.'));
      return;
    }
    final id = await showNoteSheet<String>(
      context,
      SizedBox(
        height: MediaQuery.sizeOf(context).height * .55,
        child: ListView(
          children: [
            ListTile(title: Text(tr(context, "Assign to project"))),
            for (final goal in goals)
              ListTile(
                title: Text(goal.text),
                trailing: widget.store.goalIdForView(widget.task) == goal.id
                    ? const Icon(Icons.check)
                    : null,
                onTap: () => Navigator.pop(context, goal.id),
              ),
          ],
        ),
      ),
    );
    if (id != null && mounted) {
      try {
        widget.store.assignProject(widget.date, widget.task.id, id);
      } catch (cause) {
        showError(context, cause);
      }
    }
  }

  void indent() {
    final above = widget.store.taskAbove(widget.date, widget.task.id);
    if (above == null) return;
    try {
      widget.store.nestTask(widget.date, widget.task.id, above.id);
      NotebookHaptics.tick();
    } catch (error) {
      showError(context, error);
    }
  }

  void outdent() {
    if (!widget.store.canOutdent(widget.date, widget.task.id)) return;
    widget.store.outdentTask(widget.date, widget.task.id);
    NotebookHaptics.tick();
  }

  Future<void> copyChecklist() async {
    await Clipboard.setData(
      ClipboardData(text: formatChecklist([widget.task])),
    );
    if (mounted) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(tr(context, "Copied")),
            duration: const Duration(seconds: 2),
          ),
        );
    }
  }

  // A sideways drag on a row changes its level: right nests it under the
  // task above, left moves a step out. The row follows the finger a little.
  // Only the slide listens, so following the finger never rebuilds the row.
  final _levelDrag = ValueNotifier<double>(0);
  static const _levelThreshold = 56.0;

  String agentPrompt() {
    final task = widget.task;
    return 'Execute the following task completely.\n\nObjective\n${task.text}\n${task.finish?.doneWhen == null ? '' : 'Done when: ${task.finish!.doneWhen}\n'}${task.finish?.by == null ? '' : 'Committed deadline: ${task.finish!.by}\n'}\nChecklist\n${task.subtasks.isEmpty ? '- Determine the concrete steps needed to complete the objective.' : task.subtasks.map((s) => '- ${s.text}').join('\n')}\n\nWorking rules\n- Inspect relevant context before changing anything.\n- Preserve existing work and avoid unrelated changes.\n- Complete the checklist and verify the result.\n- Report exact blockers and remaining follow-ups.\n';
  }

  @override
  Widget build(BuildContext context) {
    final task = widget.task;
    final goalId = widget.store.goalIdForView(task);
    final goal = goalId == null ? null : widget.store.findGoal(goalId);
    final siblings = widget.parentId == null
        ? widget.store.tasksFor(widget.date)
        : widget.store.findTask(widget.date, widget.parentId!)?.subtasks ??
              const <Task>[];
    final shown = siblings
        .where((t) => widget.store.preferences.showCompleted || !t.closed)
        .toList();
    void moveBy(int delta) {
      final from = siblings.indexWhere((row) => row.id == task.id);
      final at = shown.indexWhere((row) => row.id == task.id);
      final target = at + delta;
      if (from < 0 || at < 0 || target < 0 || target >= shown.length) return;
      final to = siblings.indexOf(shown[target]);
      widget.store.reorder(
        widget.date,
        widget.parentId,
        from,
        to > from ? to + 1 : to,
      );
    }

    final controlHeight = taskControlHeight(context, depth: widget.depth);
    final dragScope = TreeDragScope.of(context);
    // The grip drags the row with its steps anywhere in this day: up and down
    // picks the gap, sideways picks the level.
    Widget treeGrip(Widget child) {
      // One drag object per row, so a rebuild mid-drag keeps where it began.
      final kept = _treeDrag;
      final drag =
          kept != null &&
              kept.id == task.id &&
              kept.date == widget.date &&
              kept.depth == widget.depth
          ? kept
          : _treeDrag = TreeDrag(
              date: widget.date,
              id: task.id,
              depth: widget.depth,
            );
      final width = (MediaQuery.sizeOf(context).width - 64).clamp(160.0, 300.0);
      return Listener(
        onPointerDown: (event) => drag.start = event.position,
        child: Draggable<TreeDrag>(
          data: drag,
          maxSimultaneousDrags: 1,
          hitTestBehavior: HitTestBehavior.opaque,
          dragAnchorStrategy: pointerDragAnchorStrategy,
          onDragStarted: () {
            NotebookHaptics.tick();
            dragScope?.onStart(drag);
          },
          onDragUpdate: (details) {
            drag.pointer = details.globalPosition;
            dragScope?.onUpdate(details.globalPosition);
          },
          onDragEnd: (_) => dragScope?.onEnd(),
          feedback: Transform.translate(
            // Above the finger, so the drop line stays visible.
            offset: const Offset(-18, -84),
            child: Material(
              elevation: 6,
              color: Theme.of(context).colorScheme.surface,
              borderRadius: BorderRadius.circular(10),
              child: SizedBox(
                width: width,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        task.text.split('\n').first,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 15, color: ink),
                      ),
                      ValueListenableBuilder<String?>(
                        valueListenable: drag.destination,
                        builder: (context, label, _) => label == null
                            ? const SizedBox.shrink()
                            : Padding(
                                padding: const EdgeInsets.only(top: 3),
                                child: Text(
                                  label,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: amber,
                                  ),
                                ),
                              ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          childWhenDragging: TaskGrip(height: controlHeight, visible: false),
          child: child,
        ),
      );
    }

    final content = splitMermaid(task.text);
    final shownText = content.plain.isEmpty
        ? tr(context, "Diagram")
        : content.plain;
    // Very long notes open on their first lines with a text toggle.
    final longText =
        shownText.length > 280 || '\n'.allMatches(shownText).length >= 6;
    final hasHandle = widget.dragHandle != null || widget.reorderIndex != null;
    // A step indents its grip and checkbox together, so the grip-to-checkbox
    // gap is the same at every level. [leadingInset] is the step grip's
    // position; a step without a grip keeps the slot so its checkbox stays put.
    final isStep = widget.depth > 0;
    final gripWidth = hasHandle || isStep ? 24.0 : 0.0;
    final stepX = isStep ? widget.leadingInset : 0.0;
    final checkboxX = stepX + gripWidth;
    final contentInset = checkboxX + 42;
    final unfinished = task.subtasks.where((s) => !s.closed).length;
    final shownSteps = task.subtasks
        .where((s) => widget.store.preferences.showCompleted || !s.closed)
        .toList();
    // Earlier steps are only shown expanded; collapsed rows skip the
    // notebook-wide search on every rebuild.
    final assigned = widget.depth == 0
        ? AssignmentEntry.of(context)?.account.assignmentOf(task.id)
        : null;
    final history = widget.depth == 0 && expanded
        ? widget.store.historicalSteps(widget.date, task)
        : const <DatedTask>[];
    final tile = FreshInk(
      fresh: widget.fresh,
      child: AnimatedContainer(
        duration: motion(context, motionState),
        curve: easeOutQuart,
        color: expanded
            ? Colors.white.withValues(alpha: .34)
            : Colors.white.withValues(alpha: 0),
        child: Material(
          type: MaterialType.transparency,
          child: Padding(
            padding: EdgeInsets.only(
              left: isStep
                  ? 0
                  : hasHandle
                  ? backSwipeClearance
                  : widget.leadingInset,
              right: widget.depth == 0 ? 12 : 0,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TreeDropTarget(
                  store: widget.store,
                  date: widget.date,
                  rowId: task.id,
                  depth: widget.depth,
                  stepsShown: expanded && shownSteps.isNotEmpty,
                  minLevel: expanded && shownSteps.isNotEmpty
                      ? widget.depth + 1
                      : widget.nextDepth,
                  onPlaced: (parentId) {
                    if (parentId == task.id && !expanded) {
                      setState(() => expanded = true);
                    }
                  },
                  child: GestureDetector(
                    onHorizontalDragUpdate: (details) => _levelDrag.value =
                        (_levelDrag.value + details.delta.dx).clamp(
                          -_levelThreshold * 1.5,
                          _levelThreshold * 1.5,
                        ),
                    onHorizontalDragCancel: () => _levelDrag.value = 0,
                    onHorizontalDragEnd: (_) {
                      final drag = _levelDrag.value;
                      _levelDrag.value = 0;
                      if (drag >= _levelThreshold) indent();
                      if (drag <= -_levelThreshold) outdent();
                    },
                    child: ValueListenableBuilder<double>(
                      valueListenable: _levelDrag,
                      builder: (context, drag, row) => AnimatedSlide(
                        duration: drag == 0
                            ? motion(context, const Duration(milliseconds: 160))
                            : Duration.zero,
                        curve: easeOutQuart,
                        offset: Offset(
                          drag / 2 / MediaQuery.sizeOf(context).width,
                          0,
                        ),
                        child: row,
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (stepX > 0) SizedBox(width: stepX),
                          if (widget.dragHandle != null)
                            widget.dragHandle!
                          else if (widget.reorderIndex != null)
                            treeGrip(
                              // The row is one screen-reader item that already
                              // reads the task, so the grip adds only its move
                              // actions: no label or tooltip of its own, which
                              // would read the task's name twice.
                              Semantics(
                                customSemanticsActions: {
                                  CustomSemanticsAction(
                                    label: ui('Move up'),
                                  ): () =>
                                      moveBy(-1),
                                  CustomSemanticsAction(
                                    label: ui('Move down'),
                                  ): () =>
                                      moveBy(1),
                                  CustomSemanticsAction(
                                    label: ui('Make a step of the task above'),
                                  ): indent,
                                  if (widget.store.canOutdent(
                                    widget.date,
                                    task.id,
                                  ))
                                    CustomSemanticsAction(
                                      label: ui('Move out a level'),
                                    ): outdent,
                                },
                                // Touch shows no tooltip, so pressing and
                                // holding before moving still drags.
                                child: Tooltip(
                                  triggerMode: TooltipTriggerMode.manual,
                                  excludeFromSemantics: true,
                                  message: tr(context, "Drag to reorder"),
                                  child: TaskGrip(height: controlHeight),
                                ),
                              ),
                            )
                          else if (isStep)
                            SizedBox(width: gripWidth),
                          SizedBox(
                            width: 40,
                            height: controlHeight,
                            child: IconButton(
                              padding: EdgeInsets.zero,
                              iconSize: 24,
                              tooltip: task.closed
                                  ? tr(context, "Reopen task")
                                  : tr(context, "Complete task"),
                              onPressed: finish,
                              icon: AnimatedSwitcher(
                                duration: motion(context, motionState),
                                switchInCurve: easeOutExpo,
                                transitionBuilder: (child, animation) =>
                                    ScaleTransition(
                                      scale: Tween(
                                        begin: .6,
                                        end: 1.0,
                                      ).animate(animation),
                                      child: FadeTransition(
                                        opacity: animation,
                                        child: child,
                                      ),
                                    ),
                                child: Icon(
                                  key: ValueKey(task.status),
                                  task.status == TaskStatus.done
                                      ? Icons.check_box_rounded
                                      : task.status == TaskStatus.stopped
                                      ? Icons.stop_circle_outlined
                                      : task.status == TaskStatus.partial
                                      ? Icons.indeterminate_check_box_rounded
                                      : task.status == TaskStatus.question
                                      ? Icons.help_outline_rounded
                                      : Icons.check_box_outline_blank_rounded,
                                  color: task.closed ? mutedInk : amber,
                                ),
                              ),
                            ),
                          ),
                          Expanded(
                            child: InkWell(
                              onTap: () => tapTitle(task),
                              child: Padding(
                                padding: const EdgeInsets.fromLTRB(
                                  2,
                                  14,
                                  0,
                                  14,
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    InkStrikeText(
                                      shownText,
                                      maxLines: longText && !fullText
                                          ? 5
                                          : null,
                                      struck: task.status == TaskStatus.done,
                                      style: TextStyle(
                                        fontSize: widget.depth == 0 ? 16 : 15,
                                        height: 1.4,
                                        color: task.closed ? mutedInk : ink,
                                      ),
                                    ),
                                    for (final source in content.diagrams)
                                      Container(
                                        width: double.infinity,
                                        margin: const EdgeInsets.only(top: 8),
                                        padding: const EdgeInsets.fromLTRB(
                                          10,
                                          8,
                                          10,
                                          10,
                                        ),
                                        decoration: BoxDecoration(
                                          color: amber.withValues(alpha: .08),
                                          borderRadius: BorderRadius.circular(
                                            8,
                                          ),
                                        ),
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              tr(
                                                context,
                                                "Mermaid diagram · drawn on web and Mac",
                                              ),
                                              style: const TextStyle(
                                                fontSize: 12,
                                                color: mutedInk,
                                              ),
                                            ),
                                            const SizedBox(height: 4),
                                            SelectableText(
                                              source,
                                              style: const TextStyle(
                                                fontFamily: 'monospace',
                                                fontSize: 12,
                                                height: 1.4,
                                                color: ink,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    if (longText)
                                      TextButton(
                                        style: TextButton.styleFrom(
                                          padding: EdgeInsets.zero,
                                          minimumSize: const Size(48, 32),
                                          tapTargetSize:
                                              MaterialTapTargetSize.shrinkWrap,
                                          foregroundColor: mutedInk,
                                          textStyle: const TextStyle(
                                            fontSize: 13,
                                            decoration:
                                                TextDecoration.underline,
                                          ),
                                        ),
                                        onPressed: () => setState(
                                          () => fullText = !fullText,
                                        ),
                                        child: Text(
                                          fullText
                                              ? tr(context, "Show less")
                                              : tr(context, "Show more"),
                                        ),
                                      ),
                                    if (task.finish?.doneWhen?.isNotEmpty ==
                                        true)
                                      Padding(
                                        padding: const EdgeInsets.only(top: 5),
                                        child: Text(
                                          tr(context, "Outcome · {0}", [
                                            task.finish!.doneWhen,
                                          ]),
                                          style: const TextStyle(
                                            color: mutedInk,
                                            fontSize: 13,
                                          ),
                                        ),
                                      ),
                                    if (task.finish?.by != null ||
                                        assigned != null ||
                                        widget.showDate ||
                                        (widget.depth == 0 && goal != null) ||
                                        task.status == TaskStatus.stopped ||
                                        task.finish?.reviewReady == true)
                                      Padding(
                                        padding: const EdgeInsets.only(top: 6),
                                        child: Wrap(
                                          spacing: 12,
                                          runSpacing: 4,
                                          children: [
                                            if (widget.depth == 0 &&
                                                goal != null)
                                              Semantics(
                                                button: true,
                                                label: tr(
                                                  context,
                                                  "Open goal {0}",
                                                  [goal.text],
                                                ),
                                                child: Tooltip(
                                                  message: tr(
                                                    context,
                                                    "Open goal plan",
                                                  ),
                                                  child: InkWell(
                                                    onTap: () => Navigator.push(
                                                      context,
                                                      MaterialPageRoute<void>(
                                                        builder: (_) =>
                                                            GoalPlanScreen(
                                                              store:
                                                                  widget.store,
                                                              ai: widget.ai,
                                                              goalId: goal.id,
                                                              openFocus: widget
                                                                  .openFocus,
                                                            ),
                                                      ),
                                                    ),
                                                    child: Padding(
                                                      padding:
                                                          const EdgeInsets.symmetric(
                                                            vertical: 4,
                                                          ),
                                                      child: Row(
                                                        mainAxisSize:
                                                            MainAxisSize.min,
                                                        children: [
                                                          const Icon(
                                                            Icons.flag_outlined,
                                                            size: 14,
                                                            color: mutedInk,
                                                          ),
                                                          const SizedBox(
                                                            width: 4,
                                                          ),
                                                          Flexible(
                                                            child: Text(
                                                              goal.text,
                                                              maxLines: 1,
                                                              overflow:
                                                                  TextOverflow
                                                                      .ellipsis,
                                                              style:
                                                                  const TextStyle(
                                                                    color:
                                                                        mutedInk,
                                                                    fontSize:
                                                                        12,
                                                                  ),
                                                            ),
                                                          ),
                                                        ],
                                                      ),
                                                    ),
                                                  ),
                                                ),
                                              ),
                                            if (assigned != null)
                                              Semantics(
                                                button: true,
                                                child: InkWell(
                                                  onTap: () =>
                                                      AssignmentEntry.of(
                                                        context,
                                                      )?.open(
                                                        widget.date,
                                                        task.id,
                                                      ),
                                                  child: Padding(
                                                    padding:
                                                        const EdgeInsets.symmetric(
                                                          vertical: 4,
                                                        ),
                                                    child: Text(
                                                      tr(
                                                        context,
                                                        "Shiprite · {0}",
                                                        [
                                                          tr(
                                                            context,
                                                            assigned.label,
                                                          ),
                                                        ],
                                                      ),
                                                      style: const TextStyle(
                                                        fontSize: 12,
                                                        color: mutedInk,
                                                      ),
                                                    ),
                                                  ),
                                                ),
                                              ),
                                            if (task.finish?.by != null)
                                              Text(
                                                tr(context, "Due {0}", [
                                                  dayLabel(task.finish!.by),
                                                ]),
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  color:
                                                      task.finish!.by!
                                                                  .compareTo(
                                                                    widget
                                                                        .store
                                                                        .today,
                                                                  ) <
                                                              0 &&
                                                          !task.closed
                                                      ? const Color(0xffa64230)
                                                      : mutedInk,
                                                ),
                                              ),
                                            if (widget.showDate)
                                              Text(
                                                dayLabel(widget.date),
                                                style: const TextStyle(
                                                  fontSize: 12,
                                                  color: mutedInk,
                                                ),
                                              ),
                                            if (task.status ==
                                                TaskStatus.stopped)
                                              Text(
                                                tr(context, "Stopped"),
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  color: mutedInk,
                                                ),
                                              ),
                                            if (task.finish?.reviewReady ==
                                                true)
                                              Text(
                                                tr(
                                                  context,
                                                  "Ready for outcome review",
                                                ),
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w600,
                                                  color: amber,
                                                ),
                                              ),
                                          ],
                                        ),
                                      ),
                                    if (!expanded && task.subtasks.isNotEmpty)
                                      Padding(
                                        padding: const EdgeInsets.only(top: 7),
                                        child: Text(
                                          unfinished == 0
                                              ? tr(
                                                  context,
                                                  "All steps finished",
                                                )
                                              : unfinished == 1
                                              ? tr(context, "1 step left{0}", [
                                                  ' · ${task.subtasks.firstWhere((s) => !s.closed).text}',
                                                ])
                                              : tr(context, "{0} steps left{1}", [
                                                  unfinished,
                                                  ' · ${task.subtasks.firstWhere((s) => !s.closed).text}',
                                                ]),
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            color: mutedInk,
                                            fontSize: 12,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                          // Centred on the first line like the grip and checkbox,
                          // at every text scale.
                          SizedBox(
                            height: math.max(controlHeight, 48),
                            child: Center(
                              child: Semantics(
                                expanded: expanded,
                                child: IconButton(
                                  tooltip: expanded
                                      ? tr(
                                          context,
                                          "Hide task actions and steps",
                                        )
                                      : tr(
                                          context,
                                          "Show task actions and steps",
                                        ),
                                  onPressed: toggleDisclosure,
                                  icon: MediaQuery.disableAnimationsOf(context)
                                      ? RotatedBox(
                                          quarterTurns: expanded ? 1 : 0,
                                          child: const Icon(
                                            Icons.chevron_right_rounded,
                                          ),
                                        )
                                      : AnimatedRotation(
                                          turns: expanded ? .25 : 0,
                                          duration: animateDisclosure
                                              ? const Duration(
                                                  milliseconds: 150,
                                                )
                                              : Duration.zero,
                                          curve: const Cubic(.23, 1, .32, 1),
                                          child: const Icon(
                                            Icons.chevron_right_rounded,
                                          ),
                                        ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                // The disclosure's own animation reveals the action row and
                // steps; an AnimatedSize here relaid out mid-drag.
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (expanded) ...[
                      if (widget.revealId == task.id &&
                          widget.linkedCitation != null)
                        MynitCitation(source: widget.linkedCitation!)
                      else
                        NotebookCitation(taskId: task.id),
                      TaskActionRow(
                        inset: contentInset,
                        children: [
                          IconButton(
                            tooltip: tr(context, "Focus on task"),
                            onPressed: widget.store.focus.activeSession != null
                                ? null
                                : () {
                                    widget.store.startFocus(
                                      task,
                                      widget.store.focus.sessionDurationMinutes,
                                    );
                                    widget.openFocus();
                                  },
                            icon: const Icon(Icons.nightlight_round, size: 19),
                          ),
                          if (!task.closed)
                            IconButton(
                              tooltip: tr(context, "Add a step"),
                              onPressed: () => setState(() => adding = !adding),
                              icon: const Icon(Icons.add_rounded, size: 21),
                            ),
                          if (!task.closed)
                            IconButton(
                              tooltip: busy
                                  ? tr(context, "Preparing suggested steps")
                                  : tr(context, "Suggest steps with AI"),
                              onPressed: busy ? null : suggest,
                              icon: busy
                                  ? const SizedBox(
                                      width: 16,
                                      height: 16,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                      ),
                                    )
                                  : const Icon(
                                      Icons.auto_awesome_rounded,
                                      size: 19,
                                    ),
                            ),
                          IconButton(
                            tooltip: tr(
                              context,
                              "Move task · due date stays unchanged",
                            ),
                            onPressed: move,
                            icon: const Icon(
                              Icons.arrow_forward_rounded,
                              size: 20,
                            ),
                          ),
                          IconButton(
                            tooltip: tr(context, "Edit task"),
                            onPressed: () => editTask(
                              context,
                              widget.store,
                              widget.ai,
                              widget.date,
                              task,
                            ),
                            icon: const Icon(Icons.edit_rounded, size: 19),
                          ),
                          PopupMenuButton<String>(
                            tooltip: tr(context, "More task actions"),
                            icon: const Icon(
                              Icons.more_horiz_rounded,
                              size: 21,
                            ),
                            onSelected: (action) async {
                              if (action == 'shiprite') {
                                AssignmentEntry.of(context)
                                    ?.open(widget.date, widget.task.id);
                                return;
                              }
                              if (action == 'project') {
                                await assignProject();
                                return;
                              }
                              if (action == 'edit') {
                                await editTask(
                                  context,
                                  widget.store,
                                  widget.ai,
                                  widget.date,
                                  task,
                                );
                              }
                              if (action == 'delete') {
                                widget.store.deleteTask(widget.date, task.id);
                              }
                              if (action == 'checklist') {
                                await copyChecklist();
                                return;
                              }
                              if (action == 'indent') {
                                indent();
                                return;
                              }
                              if (action == 'outdent') {
                                outdent();
                                return;
                              }
                              if (action == 'copy') {
                                await Clipboard.setData(
                                  ClipboardData(text: agentPrompt()),
                                );
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        tr(context, "Agent prompt copied"),
                                      ),
                                    ),
                                  );
                                }
                              }
                              if (action == 'question') {
                                widget.store.updateTask(
                                  widget.date,
                                  task.id,
                                  status: TaskStatus.question,
                                );
                              }
                              if (action == 'partial') {
                                widget.store.updateTask(
                                  widget.date,
                                  task.id,
                                  status: TaskStatus.partial,
                                );
                              }
                              if (action == 'stop') {
                                widget.store.updateTask(
                                  widget.date,
                                  task.id,
                                  status: TaskStatus.stopped,
                                );
                              }
                            },
                            itemBuilder: (_) => [
                              if (AssignmentEntry.of(context) != null)
                                PopupMenuItem(
                                  value: 'shiprite',
                                  child: Text(
                                    tr(context, "Assign in Shiprite"),
                                  ),
                                ),
                              PopupMenuItem(
                                value: 'project',
                                child: Text(tr(context, "Assign to project")),
                              ),
                              PopupMenuItem(
                                value: 'edit',
                                child: Text(tr(context, "Edit task")),
                              ),
                              PopupMenuItem(
                                value: 'checklist',
                                child: Text(tr(context, "Copy as checklist")),
                              ),
                              PopupMenuItem(
                                value: 'copy',
                                child: Text(
                                  tr(context, "Copy as agent prompt"),
                                ),
                              ),
                              if (widget.store.taskAbove(
                                        widget.date,
                                        task.id,
                                      ) !=
                                      null &&
                                  widget.store.canNest(
                                    widget.date,
                                    task.id,
                                    widget.store
                                        .taskAbove(widget.date, task.id)!
                                        .id,
                                  ))
                                PopupMenuItem(
                                  value: 'indent',
                                  child: Text(
                                    tr(
                                      context,
                                      "Make a step of the task above",
                                    ),
                                  ),
                                ),
                              if (widget.store.canOutdent(widget.date, task.id))
                                PopupMenuItem(
                                  value: 'outdent',
                                  child: Text(tr(context, "Move out a level")),
                                ),
                              if (!task.closed) ...[
                                PopupMenuItem(
                                  value: 'question',
                                  child: Text(tr(context, "Mark as question")),
                                ),
                                PopupMenuItem(
                                  value: 'partial',
                                  child: Text(tr(context, "Mark partly done")),
                                ),
                                PopupMenuItem(
                                  value: 'stop',
                                  child: Text(tr(context, "Stop task")),
                                ),
                              ],
                              PopupMenuItem(
                                value: 'delete',
                                child: Text(
                                  widget.date == widget.store.today &&
                                          isRoutineTask(task.id, widget.date)
                                      ? tr(context, "Skip today")
                                      : tr(context, "Delete task"),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                      if (adding)
                        Padding(
                          padding: EdgeInsets.fromLTRB(
                            checkboxX + 20,
                            4,
                            8,
                            12,
                          ),
                          child: NotebookCaptureField(
                            controller: step,
                            focusNode: stepFocus,
                            autofocus: true,
                            hint: tr(context, "Add a step"),
                            actionLabel: tr(context, "Add step"),
                            icon: Icons.add,
                            onAdd: addStep,
                          ),
                        ),
                      for (var i = 0; i < shownSteps.length; i++)
                        TaskTile(
                          key: ValueKey(shownSteps[i].id),
                          store: widget.store,
                          ai: widget.ai,
                          date: widget.date,
                          task: shownSteps[i],
                          openFocus: widget.openFocus,
                          depth: widget.depth + 1,
                          leadingInset: stepX + _stepIndent,
                          parentId: task.id,
                          reorderIndex: i,
                          // The row after the last step is the one after this task.
                          nextDepth: i < shownSteps.length - 1
                              ? widget.depth + 1
                              : widget.nextDepth,
                          revealId: widget.revealId,
                          linkedCitation: widget.linkedCitation,
                        ),
                    ],
                  ],
                ),
                // Suggested steps appear as the model writes them; they are
                // added (with Undo) once the answer is complete.
                if (widget.store.breakdownDrafts['${widget.date}/${task.id}']
                    case final drafts?)
                  Padding(
                    padding: EdgeInsets.fromLTRB(contentInset, 0, 8, 6),
                    child: Semantics(
                      liveRegion: true,
                      label: tr(context, "Preparing suggested steps…"),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          for (final step in drafts)
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: 3),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Padding(
                                    padding: EdgeInsets.only(top: 2, right: 10),
                                    child: Icon(
                                      Icons.check_box_outline_blank_rounded,
                                      size: 18,
                                      color: mutedInk,
                                    ),
                                  ),
                                  Expanded(
                                    child: Text(
                                      step,
                                      style: const TextStyle(
                                        fontSize: 15,
                                        color: mutedInk,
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
                if (widget.store.breakdownErrors['${widget.date}/${task.id}']
                    case final error?)
                  Padding(
                    padding: EdgeInsets.fromLTRB(contentInset, 0, 4, 6),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            errorText(error),
                            style: const TextStyle(
                              fontSize: 13,
                              color: mutedInk,
                            ),
                          ),
                        ),
                        IconButton(
                          tooltip: tr(context, "Dismiss error"),
                          onPressed: () => widget.store.dismissBreakdownError(
                            widget.date,
                            task.id,
                          ),
                          icon: const Icon(Icons.close, size: 18),
                        ),
                      ],
                    ),
                  ),
                if (expanded && history.isNotEmpty)
                  Padding(
                    padding: EdgeInsets.only(left: contentInset),
                    child: ExpansionTile(
                      tilePadding: EdgeInsets.zero,
                      title: Text(
                        tr(context, "Earlier steps ({0})", [history.length]),
                        style: const TextStyle(fontSize: 13, color: mutedInk),
                      ),
                      children: [
                        for (final old in history)
                          ListTile(
                            dense: true,
                            contentPadding: EdgeInsets.zero,
                            leading: Icon(
                              old.task.status == TaskStatus.done
                                  ? Icons.check
                                  : old.task.status == TaskStatus.stopped
                                  ? Icons.stop_circle_outlined
                                  : Icons.history,
                              size: 18,
                            ),
                            title: Text(
                              old.task.text,
                              style: const TextStyle(fontSize: 13),
                            ),
                            subtitle: Text(
                              '${dayLabel(old.date)} · ${taskStatusDisplayLabel(old.task.status.name)}',
                            ),
                          ),
                      ],
                    ),
                  ),
                // Rows are grouped by spacing; no rule between tasks.
                if (widget.depth == 0) const SizedBox(height: 2),
              ],
            ),
          ),
        ),
      ),
    );
    if (dragScope == null) return tile;
    return ValueListenableBuilder<TreeDrag?>(
      valueListenable: dragScope.active,
      builder: (context, active, child) => AnimatedOpacity(
        opacity: active?.id == task.id ? .35 : 1,
        duration: motion(context, const Duration(milliseconds: 120)),
        child: child,
      ),
      child: tile,
    );
  }
}

Future<void> editTask(
  BuildContext context,
  StickyStore store,
  AiService ai,
  String date,
  Task task,
) async {
  await showNoteSheet<void>(
    context,
    TaskEditor(store: store, ai: ai, date: date, task: task),
    // A drag gesture cannot be intercepted; Back and the scrim save the
    // edits, with Undo, through the editor's PopScope.
    enableDrag: false,
  );
}

class TaskEditor extends StatefulWidget {
  final StickyStore store;
  final AiService ai;
  final String date;
  final Task task;
  const TaskEditor({
    super.key,
    required this.store,
    required this.ai,
    required this.date,
    required this.task,
  });
  @override
  State<TaskEditor> createState() => _TaskEditorState();
}

class _TaskEditorState extends State<TaskEditor> {
  late final TextEditingController title = TextEditingController(
    text: widget.task.text,
  );
  late final TextEditingController outcome = TextEditingController(
    text: widget.task.finish?.doneWhen ?? '',
  );

  /// "Done when" as stored when last read; an untouched field follows a
  /// brief draft that lands while the editor is open.
  late String storedOutcome = (widget.task.finish?.doneWhen ?? '').trim();
  late final BriefFields brief = BriefFields(widget.task);
  late String? due = widget.task.finish?.by;
  String? suggestion;
  bool busy = false;

  @override
  void initState() {
    super.initState();
    title.addListener(_refresh);
    outcome.addListener(_refresh);
    widget.store.addListener(_follow);
  }

  void _refresh() {
    if (mounted) setState(() {});
  }

  void _follow() {
    final stored = widget.store.findTask(widget.date, widget.task.id);
    if (stored == null || !mounted) return;
    final doneWhen = (stored.finish?.doneWhen ?? '').trim();
    if (doneWhen != storedOutcome) {
      if (!outcomeTouched) outcome.text = doneWhen;
      storedOutcome = doneWhen;
    }
    brief.follow(stored);
    setState(() {});
    WidgetsBinding.instance.addPostFrameCallback((_) => brief.releaseRetired());
  }

  bool get outcomeTouched => outcome.text.trim() != storedOutcome;

  bool get dirty =>
      title.text.trim() != widget.task.text.trim() ||
      outcomeTouched ||
      due != widget.task.finish?.by ||
      suggestion?.isNotEmpty == true ||
      brief.dirty;

  /// Saves with Undo and closes. Leaving by Back or the scrim saves too; an
  /// empty title keeps the previous one. A hidden brief is never written.
  void save() {
    try {
      widget.store.editTaskDetails(
        widget.date,
        widget.task.id,
        text: title.text,
        outcome: outcomeTouched ? outcome.text : null,
        due: due,
        brief: briefsAvailable(context) ? brief.edit() : null,
      );
    } catch (error) {
      // Keep the sheet and its edits open when the task moved or is too long.
      showError(context, error);
      return;
    }
    Navigator.pop(context);
  }

  @override
  void dispose() {
    widget.store.removeListener(_follow);
    title.dispose();
    outcome.dispose();
    brief.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !dirty,
    onPopInvokedWithResult: (didPop, _) {
      if (!didPop) save();
    },
    child: _buildEditor(context),
  );

  Widget _buildEditor(BuildContext context) => ConstrainedBox(
    constraints: BoxConstraints(
      maxHeight: MediaQuery.sizeOf(context).height * .8,
    ),
    child: SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            tr(context, "Edit task"),
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 20),
          TextField(
            controller: title,
            autofocus: widget.task.text.isEmpty,
            maxLines: null,
            textCapitalization: TextCapitalization.sentences,
            scrollPadding: const EdgeInsets.only(bottom: 120),
            decoration: InputDecoration(
              labelText: tr(context, "Task"),
              errorText: title.text.trim().isEmpty
                  ? tr(context, "Write a task first")
                  : null,
            ),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: outcome,
            maxLines: null,
            textCapitalization: TextCapitalization.sentences,
            scrollPadding: const EdgeInsets.only(bottom: 120),
            decoration: InputDecoration(
              labelText: doneWhenLabel(tr(context, "Done when…")),
            ),
          ),
          const SizedBox(height: 4),
          EditorAction(
            onPressed: busy
                ? null
                : () async {
                    setState(() => busy = true);
                    try {
                      final draft = widget.task.clone()..text = title.text;
                      final response = await widget.ai.breakdown(
                        widget.store.preferences,
                        draft,
                        outcomeOnly: true,
                      );
                      if (mounted) {
                        setState(() => suggestion = response.outcome);
                      }
                    } catch (e) {
                      if (context.mounted) showError(context, e);
                    } finally {
                      if (mounted) setState(() => busy = false);
                    }
                  },
            icon: busy
                ? const SizedBox.square(
                    dimension: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.auto_awesome_outlined),
            label: tr(context, "Suggest outcome"),
          ),
          if (suggestion?.isNotEmpty == true)
            Container(
              margin: const EdgeInsets.only(bottom: 16),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xfff1e2a0),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    tr(context, "Unsaved suggestion"),
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                  ),
                  Text(suggestion!),
                  TextButton(
                    onPressed: () => setState(() {
                      outcome.text = suggestion!;
                      suggestion = null;
                    }),
                    child: Text(tr(context, "Use suggestion")),
                  ),
                ],
              ),
            ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            minLeadingWidth: editorControlColumn,
            horizontalTitleGap: editorContentInset - editorControlColumn,
            leading: const Icon(Icons.event_outlined),
            title: Text(
              due == null ? tr(context, "No due date") : weekdayDayLabel(due),
            ),
            onTap: () async {
              final date = await showDatePicker(
                context: context,
                initialDate: due == null ? DateTime.now() : parseDate(due!),
                firstDate: DateTime(1970),
                lastDate: DateTime(2100),
              );
              if (date != null && mounted) setState(() => due = dateKey(date));
            },
            trailing: due == null
                ? null
                : IconButton(
                    tooltip: tr(context, "Clear due date"),
                    onPressed: () => setState(() => due = null),
                    icon: const Icon(Icons.close),
                  ),
          ),
          if (widget.task.finish?.deadlineChanges.isNotEmpty == true)
            ExpansionTile(
              title: Text(tr(context, "Deadline history")),
              tilePadding: EdgeInsets.zero,
              children: [
                for (final change in widget.task.finish!.deadlineChanges)
                  ListTile(
                    dense: true,
                    title: Text(
                      '${change['from'] == null ? tr(context, "No due date") : dayLabel(change['from'] as String?)} → ${change['to'] == null ? tr(context, "No due date") : dayLabel(change['to'] as String?)}',
                    ),
                    subtitle: Text(timestampLabel(change['at'] as String?)),
                  ),
              ],
            ),
          _BriefGate(
            builder: (context) => BriefSection(
              store: widget.store,
              ai: widget.ai,
              date: widget.date,
              taskId: widget.task.id,
              fields: brief,
              doneWhen: outcome,
              onChanged: _refresh,
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              TextButton(
                // Cancel is the one way to leave without saving.
                onPressed: () => Navigator.pop(context),
                child: Text(tr(context, "Cancel")),
              ),
              const Spacer(),
              FilledButton(
                onPressed: title.text.trim().isEmpty ? null : save,
                child: Text(tr(context, "Save")),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

/// Shows the brief only where it can be saved; follows the account, so the
/// section appears once the sync host reports that it stores briefs.
class _BriefGate extends StatelessWidget {
  const _BriefGate({required this.builder});

  final WidgetBuilder builder;

  @override
  Widget build(BuildContext context) {
    final account = AssignmentEntry.of(context)?.account;
    if (account == null) return builder(context);
    return ListenableBuilder(
      listenable: account,
      builder: (context, _) =>
          account.briefsAllowed ? builder(context) : const SizedBox.shrink(),
    );
  }
}

/// The expanded task's buttons on a single line at every phone width.
///
/// Buttons share the row from the text column and narrow to 40 px before
/// the row moves left towards the checkbox, so the last button (More task
/// actions) never drops onto a line of its own.
/// How far each step level moves its grip and checkbox right.
const _stepIndent = 20.0;

/// Space before a top-level grip so a sideways drag starts outside the
/// Android back-swipe zone at the screen's left edge.
const backSwipeClearance = 12.0;

class TaskActionRow extends StatelessWidget {
  const TaskActionRow({super.key, required this.inset, required this.children});

  final double inset;
  final List<Widget> children;

  static const _widest = 52.0;
  static const _narrowest = 40.0;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final count = children.length;
      final start = math.max(
        0.0,
        math.min(inset, box.maxWidth - _narrowest * count),
      );
      final slot = math.min(_widest, (box.maxWidth - start) / count);
      return Padding(
        padding: EdgeInsetsDirectional.only(start: start),
        child: Row(
          children: [
            for (final child in children)
              SizedBox(
                width: slot,
                height: 48,
                child: Center(child: child),
              ),
          ],
        ),
      );
    },
  );
}
