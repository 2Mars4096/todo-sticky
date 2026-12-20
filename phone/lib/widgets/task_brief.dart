import '../date_labels.dart';
import '../interface_locale.dart';

import 'dart:convert';

import 'package:flutter/material.dart';

import '../app.dart' show amber, errorText, mutedInk, showNoteSheet;
import '../models/models.dart';
import '../services/ai_service.dart';
import '../services/cloud_sync.dart' show dianeSharedOrigin;
import '../state/sticky_store.dart';
import 'assignment_entry.dart';
import 'notebook_motion.dart';

/// The task editor's grid: a 24 px control column at the left edge, then
/// the content column [editorContentInset] in. Icons, checkboxes and the due
/// date share the first; titles, input text and chips share the second.
const editorControlColumn = 24.0;
const editorContentInset = 44.0;

/// Width of the brief's right column; every Remove is centred on it, half
/// its width in from the fields' right edge.
const editorTrailingColumn = 48.0;

/// A quiet editor action on the grid: icon in the control column, label in
/// the content column, at least 48 px tall.
class EditorAction extends StatelessWidget {
  const EditorAction({
    super.key,
    required this.icon,
    required this.label,
    required this.onPressed,
  });

  final Widget icon;
  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: TextButton(
      onPressed: onPressed,
      style: TextButton.styleFrom(
        padding: const EdgeInsetsDirectional.only(end: 12),
        minimumSize: const Size(48, 48),
        alignment: AlignmentDirectional.centerStart,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            width: editorControlColumn,
            child: IconTheme.merge(
              data: const IconThemeData(size: 20),
              child: Center(child: icon),
            ),
          ),
          const SizedBox(width: editorContentInset - editorControlColumn),
          Flexible(child: Text(label)),
        ],
      ),
    ),
  );
}

/// The first missing item in words, in the order every client checks.
String briefGapLabel(
  BuildContext context,
  ({BriefGap gap, Object? detail}) missing,
) => switch (missing.gap) {
  BriefGap.destination => tr(context, "Choose a destination"),
  BriefGap.deliverable => tr(context, "Add a deliverable"),
  BriefGap.doneWhen => tr(context, "Add when it's done"),
  BriefGap.inputs => tr(context, "{0} inputs still open", [missing.detail]),
  BriefGap.dependency => tr(context, "Waiting on {0}", [missing.detail]),
};

/// Whether briefs can be edited here: always without an account or with
/// sync off; with sync on only when the host stores them, so a synced day
/// never carries a brief its host would refuse.
bool briefsAvailable(BuildContext context) =>
    AssignmentEntry.of(context)?.account.briefsAllowed ?? true;

/// Whether a shared workspace is chosen for assignments on this device. It
/// is read locally; the editor never waits on the network for it.
bool briefDestinationChosen(BuildContext context) {
  final account = AssignmentEntry.of(context)?.account;
  if (account == null || account.session?.origin != dianeSharedOrigin) {
    return false;
  }
  try {
    return account.selectedWorkspace.isNotEmpty;
  } on StateError {
    return false;
  }
}

class BriefInputField {
  BriefInputField(
    this.id,
    String text,
    this.done,
    this.extra, {
    this.fresh = false,
  }) : text = TextEditingController(text: text);
  final String id;
  final Map<String, dynamic> extra;
  final TextEditingController text;
  final FocusNode focus = FocusNode();
  bool done;
  bool fresh;
  bool leaving = false;

  void dispose() {
    text.dispose();
    focus.dispose();
  }
}

/// The editor's copy of a brief. A field the person has not touched follows
/// the stored task, so a draft that lands while editing shows up; a touched
/// field is theirs and wins on save.
class BriefFields {
  BriefFields(Task task) {
    _readText(task, force: true);
    _readInputs(task, force: true);
    _readDepends(task, force: true);
  }

  final outcome = TextEditingController();
  final deliverable = TextEditingController();
  final inputs = <BriefInputField>[];
  List<String> dependsOn = [];
  String _outcome = '', _deliverable = '', _inputs = '[]', _depends = '[]';
  final _retired = <BriefInputField>[];

  List<BriefInputField> get _live => inputs.where((i) => !i.leaving).toList();

  String _inputKey(Iterable<({String id, String text, bool done})> rows) =>
      jsonEncode([
        for (final row in rows)
          if (row.text.trim().isNotEmpty) [row.id, row.text.trim(), row.done],
      ]);

  String get _currentInputs =>
      _inputKey(_live.map((i) => (id: i.id, text: i.text.text, done: i.done)));

  bool get outcomeTouched => outcome.text.trim() != _outcome;
  bool get deliverableTouched => deliverable.text.trim() != _deliverable;
  bool get inputsTouched => _currentInputs != _inputs;
  bool get dependsTouched => jsonEncode(dependsOn) != _depends;
  bool get dirty =>
      outcomeTouched || deliverableTouched || inputsTouched || dependsTouched;
  bool get hasContent =>
      outcome.text.trim().isNotEmpty ||
      deliverable.text.trim().isNotEmpty ||
      _live.isNotEmpty ||
      dependsOn.isNotEmpty;

  void _readText(Task task, {bool force = false}) {
    final brief = task.finish?.brief;
    final storedOutcome = brief?.outcome?.trim() ?? '';
    final storedDeliverable = brief?.deliverable?.trim() ?? '';
    if (force || !outcomeTouched) {
      _outcome = storedOutcome;
      if (outcome.text.trim() != storedOutcome) outcome.text = storedOutcome;
    }
    if (force || !deliverableTouched) {
      _deliverable = storedDeliverable;
      if (deliverable.text.trim() != storedDeliverable) {
        deliverable.text = storedDeliverable;
      }
    }
  }

  void _readInputs(Task task, {bool force = false}) {
    final stored = task.finish?.brief?.inputs ?? const <BriefInput>[];
    final key = _inputKey(
      stored.map((i) => (id: i.id, text: i.text, done: i.done)),
    );
    if (!force && (inputsTouched || key == _inputs)) return;
    _inputs = key;
    _retired.addAll(inputs);
    inputs
      ..clear()
      ..addAll(
        stored.map(
          (i) => BriefInputField(i.id, i.text, i.done, i.extra, fresh: !force),
        ),
      );
  }

  void _readDepends(Task task, {bool force = false}) {
    final stored = [...?task.finish?.brief?.dependsOn];
    if (!force && dependsTouched) return;
    dependsOn = stored;
    _depends = jsonEncode(stored);
  }

  /// Follows the stored task for every untouched field.
  void follow(Task task) {
    _readText(task);
    _readInputs(task);
    _readDepends(task);
  }

  /// Controllers of rows replaced by [follow], released after the frame that
  /// stops showing them.
  void releaseRetired() {
    for (final field in _retired) {
      field.dispose();
    }
    _retired.clear();
  }

  BriefInputField addInput() {
    final field = BriefInputField(newId(), '', false, {}, fresh: true);
    inputs.add(field);
    return field;
  }

  /// Only touched fields; null keeps what is stored.
  BriefEdit edit() => BriefEdit(
    outcome: outcomeTouched ? outcome.text : null,
    deliverable: deliverableTouched ? deliverable.text : null,
    inputs: inputsTouched
        ? [
            for (final i in _live)
              BriefInput(
                id: i.id,
                text: i.text.text,
                done: i.done,
                extra: i.extra,
              ),
          ]
        : null,
    dependsOn: dependsTouched ? [...dependsOn] : null,
  );

  /// The brief as currently written, for the ready check.
  TaskBrief preview() => TaskBrief(
    outcome: outcome.text,
    deliverable: deliverable.text,
    inputs: [
      for (final i in _live)
        if (i.text.text.trim().isNotEmpty)
          BriefInput(id: i.id, text: i.text.text, done: i.done),
    ],
    dependsOn: [...dependsOn],
  );

  void dispose() {
    outcome.dispose();
    deliverable.dispose();
    for (final field in inputs) {
      field.dispose();
    }
    releaseRetired();
  }
}

/// Grows in on mount and folds away when [visible] turns false; either can
/// be interrupted midway. Instant with reduced motion.
class _Fold extends StatefulWidget {
  const _Fold({
    super.key,
    required this.visible,
    required this.animateIn,
    required this.onGone,
    required this.child,
  });

  final bool visible, animateIn;
  final VoidCallback onGone;
  final Widget child;

  @override
  State<_Fold> createState() => _FoldState();
}

class _FoldState extends State<_Fold> with SingleTickerProviderStateMixin {
  late final AnimationController fold = AnimationController(
    vsync: this,
    duration: motionState,
    reverseDuration: const Duration(milliseconds: 160),
    value: widget.animateIn ? 0 : 1,
  );
  late final CurvedAnimation curve = CurvedAnimation(
    parent: fold,
    curve: easeOutQuart,
    reverseCurve: Curves.easeInCubic,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final still = reduceMotion(context);
    if (still) {
      fold.value = widget.visible ? 1 : 0;
    } else if (widget.visible && fold.value < 1 && !fold.isAnimating) {
      fold.forward();
    }
  }

  @override
  void didUpdateWidget(_Fold old) {
    super.didUpdateWidget(old);
    if (old.visible == widget.visible) return;
    if (reduceMotion(context)) {
      fold.value = widget.visible ? 1 : 0;
      if (!widget.visible) _gone();
      return;
    }
    if (widget.visible) {
      fold.forward();
    } else {
      fold.reverse().whenCompleteOrCancel(() {
        if (mounted && fold.isDismissed) _gone();
      });
    }
  }

  void _gone() =>
      WidgetsBinding.instance.addPostFrameCallback((_) => widget.onGone());

  @override
  void dispose() {
    curve.dispose();
    fold.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizeTransition(
    sizeFactor: curve,
    alignment: Alignment.topCenter,
    child: FadeTransition(opacity: curve, child: widget.child),
  );
}

/// The brief in the task editor: outcome, deliverable, inputs, dependencies
/// and an AI draft. "Done when" stays in its own field above it.
class BriefSection extends StatefulWidget {
  const BriefSection({
    super.key,
    required this.store,
    required this.ai,
    required this.date,
    required this.taskId,
    required this.fields,
    required this.doneWhen,
    required this.onChanged,
  });

  final StickyStore store;
  final AiService ai;
  final String date, taskId;
  final BriefFields fields;
  final TextEditingController doneWhen;
  final VoidCallback onChanged;

  @override
  State<BriefSection> createState() => _BriefSectionState();
}

class _BriefSectionState extends State<BriefSection> {
  late bool open = widget.fields.hasContent;
  bool draftedHere = false;

  BriefFields get fields => widget.fields;

  // Open tasks to depend on, read once per notebook revision rather than on
  // every keystroke in the editor.
  int _choicesRevision = -1;
  List<DatedTask> _choices = const [];
  List<DatedTask> get _allChoices {
    final store = widget.store;
    if (_choicesRevision != store.revision) {
      _choicesRevision = store.revision;
      _choices = store.dependencyChoices(widget.date, widget.taskId);
    }
    return _choices;
  }

  void _changed() => widget.onChanged();

  void _addInput() {
    final field = fields.addInput();
    _changed();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      field.focus.requestFocus();
    });
  }

  void _removeInput(BriefInputField field) {
    field.leaving = true;
    if (field.focus.hasFocus) field.focus.unfocus();
    _changed();
  }

  void _forget(BriefInputField field) {
    if (!fields.inputs.remove(field)) return;
    field.dispose();
    if (mounted) _changed();
  }

  Future<void> _pickDependency() async {
    final choices = _allChoices
        .where((row) => !fields.dependsOn.contains(row.task.id))
        .toList();
    if (choices.isEmpty) return;
    final id = await showNoteSheet<String>(
      context,
      _DependencyPicker(choices: choices),
    );
    if (id == null || !mounted || fields.dependsOn.contains(id)) return;
    fields.dependsOn = [...fields.dependsOn, id];
    _changed();
  }

  void _draft() {
    final store = widget.store, ai = widget.ai;
    final account = AssignmentEntry.of(context)?.account;
    setState(() => draftedHere = true);
    store.draftBrief(widget.date, widget.taskId, (original) async {
      Map<String, dynamic>? evidence;
      if (account != null && account.session?.origin == dianeSharedOrigin) {
        // Meeting evidence helps the draft but never holds it up.
        try {
          final source = await account
              .notebookCitation(original.id)
              .timeout(const Duration(seconds: 5));
          final excerpts = source?['excerpts'];
          if (source != null && excerpts is List) {
            evidence = {
              if (source['title'] is String) 'title': source['title'],
              'excerpts': [
                for (final e in excerpts.whereType<Map>())
                  if (e['quote'] is String) e['quote'],
              ],
            };
          }
        } on Object {
          evidence = null;
        }
      }
      return ai.draftBrief(store.preferences, original, evidence: evidence);
    });
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    final key = '${widget.date}/${widget.taskId}';
    final missing = briefGap(
      Task(
        id: widget.taskId,
        text: '',
        finish: FinishPromise(
          doneWhen: widget.doneWhen.text,
          brief: fields.preview(),
        ),
      ),
      destination: briefDestinationChosen(context),
      lookup: store.taskById,
    );
    final quiet = Theme.of(context).textTheme.bodyMedium
        ?.copyWith(color: mutedInk);
    final drafting = store.draftingBrief(widget.date, widget.taskId);
    final error = store.briefErrors[key];
    final choices = _allChoices.where(
      (row) => !fields.dependsOn.contains(row.task.id),
    );
    // Advisory: only a task with a brief shows what it still needs.
    final showLine = missing != null && fields.hasContent;
    return ExpansionTile(
      initiallyExpanded: open,
      tilePadding: EdgeInsets.zero,
      childrenPadding: EdgeInsets.zero,
      expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
      expansionAnimationStyle: AnimationStyle(
        duration: motion(context, motionState),
        reverseDuration: motion(context, const Duration(milliseconds: 160)),
        curve: easeOutQuart,
        reverseCurve: Curves.easeInCubic,
      ),
      onExpansionChanged: (value) => setState(() => open = value),
      title: Text(
        tr(context, "Brief"),
        style: Theme.of(context).textTheme.titleMedium,
      ),
      subtitle: showLine
          ? Semantics(
              liveRegion: true,
              child: Text(
                briefGapLabel(context, missing),
                style: quiet,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            )
          : null,
      children: [
        const SizedBox(height: 8),
        TextField(
          controller: fields.outcome,
          maxLines: null,
          textCapitalization: TextCapitalization.sentences,
          scrollPadding: const EdgeInsets.only(bottom: 120),
          onChanged: (_) => _changed(),
          decoration: InputDecoration(labelText: tr(context, "Outcome")),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: fields.deliverable,
          maxLines: null,
          textCapitalization: TextCapitalization.sentences,
          scrollPadding: const EdgeInsets.only(bottom: 120),
          onChanged: (_) => _changed(),
          decoration: InputDecoration(labelText: tr(context, "Deliverable")),
        ),
        const SizedBox(height: 8),
        for (final field in fields.inputs)
          _Fold(
            key: ObjectKey(field),
            visible: !field.leaving,
            animateIn: field.fresh,
            onGone: () => _forget(field),
            child: _InputRow(
              field: field,
              onToggle: () {
                field.done = !field.done;
                NotebookHaptics.tick();
                _changed();
              },
              onChanged: _changed,
              onRemove: () => _removeInput(field),
              onSubmitted: () {
                if (field.text.text.trim().isNotEmpty &&
                    fields.inputs.length < briefListLimit) {
                  _addInput();
                }
              },
            ),
          ),
        EditorAction(
          icon: const Icon(Icons.add),
          label: tr(context, "Add input"),
          onPressed: fields.inputs.length < briefListLimit ? _addInput : null,
        ),
        // The action names the chips below it; with nothing left to pick it
        // stays as their label.
        if (choices.isNotEmpty || fields.dependsOn.isNotEmpty)
          EditorAction(
            icon: const Icon(Icons.link),
            label: tr(context, "Depends on"),
            onPressed:
                choices.isEmpty || fields.dependsOn.length >= briefListLimit
                ? null
                : _pickDependency,
          ),
        if (fields.dependsOn.isNotEmpty)
          _DependencyChips(
            ids: fields.dependsOn,
            lookup: store.taskById,
            onRemove: (id) {
              fields.dependsOn = [
                for (final other in fields.dependsOn)
                  if (other != id) other,
              ];
              _changed();
            },
          ),
        EditorAction(
          icon: drafting
              ? const SizedBox.square(
                  dimension: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Icon(Icons.auto_awesome_outlined),
          label: tr(context, "Draft brief"),
          onPressed: drafting ? null : _draft,
        ),
        if (draftedHere && store.undoLabel == ui("Brief drafted"))
          Padding(
            padding: const EdgeInsetsDirectional.only(
              start: editorContentInset,
            ),
            child: Row(
              children: [
                Flexible(
                  child: Semantics(
                    liveRegion: true,
                    child: Text(tr(context, "Brief drafted"), style: quiet),
                  ),
                ),
                const SizedBox(width: 8),
                TextButton(
                  onPressed: store.undo,
                  child: Text(tr(context, "Undo")),
                ),
              ],
            ),
          )
        else if (error != null && !drafting)
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(
              editorContentInset,
              0,
              0,
              8,
            ),
            child: Semantics(
              liveRegion: true,
              child: Text(
                errorText(error),
                style: quiet?.copyWith(
                  color: Theme.of(context).colorScheme.error,
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// One input: a checkbox on the control column, centred on the first text
/// line, the text on the content column and Remove at the end.
class _InputRow extends StatelessWidget {
  const _InputRow({
    required this.field,
    required this.onToggle,
    required this.onChanged,
    required this.onRemove,
    required this.onSubmitted,
  });

  final BriefInputField field;
  final VoidCallback onToggle, onChanged, onRemove, onSubmitted;

  @override
  Widget build(BuildContext context) {
    final style = Theme.of(context).textTheme.bodyLarge!;
    final line = MediaQuery.textScalerOf(context)
        .scale(style.fontSize! * (style.height ?? 1.4));
    // One text line plus equal space above and below fills at least 48 px;
    // the checkbox and Remove centre on that first line.
    final pad = ((48 - line) / 2).clamp(8.0, 24.0);
    final first = line + pad * 2;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: editorContentInset,
          height: first,
          child: Semantics(
            checked: field.done,
            label: field.text.text,
            child: InkResponse(
              onTap: onToggle,
              radius: 22,
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: AnimatedSwitcher(
                  duration: motion(context, motionState),
                  switchInCurve: easeOutExpo,
                  transitionBuilder: (child, animation) => ScaleTransition(
                    scale: Tween(begin: .6, end: 1.0).animate(animation),
                    child: FadeTransition(opacity: animation, child: child),
                  ),
                  child: Icon(
                    key: ValueKey(field.done),
                    field.done
                        ? Icons.check_box_rounded
                        : Icons.check_box_outline_blank_rounded,
                    size: editorControlColumn,
                    color: field.done ? mutedInk : amber,
                  ),
                ),
              ),
            ),
          ),
        ),
        Expanded(
          child: TextField(
            controller: field.text,
            focusNode: field.focus,
            maxLines: null,
            keyboardType: TextInputType.text,
            textInputAction: TextInputAction.done,
            textCapitalization: TextCapitalization.sentences,
            scrollPadding: const EdgeInsets.only(bottom: 120),
            onChanged: (_) => onChanged(),
            onSubmitted: (_) => onSubmitted(),
            style: style.copyWith(
              color: field.done ? mutedInk : null,
              decoration: field.done ? TextDecoration.lineThrough : null,
              decorationColor: mutedInk,
            ),
            decoration: InputDecoration(
              isCollapsed: true,
              filled: false,
              border: InputBorder.none,
              enabledBorder: InputBorder.none,
              focusedBorder: InputBorder.none,
              contentPadding: EdgeInsets.symmetric(vertical: pad),
            ),
          ),
        ),
        SizedBox(
          width: editorTrailingColumn,
          height: first,
          child: _RemoveButton(onPressed: onRemove),
        ),
      ],
    );
  }
}

/// Dependencies as full-width chips on the content column: open ones wait,
/// finished ones show a check. An id that no longer resolves shows nothing.
class _DependencyChips extends StatelessWidget {
  const _DependencyChips({
    required this.ids,
    required this.lookup,
    required this.onRemove,
  });

  final List<String> ids;
  final Task? Function(String id) lookup;
  final void Function(String id) onRemove;

  @override
  Widget build(BuildContext context) {
    final chips = [
      for (final id in ids)
        if (lookup(id) case final task?) (id: id, task: task),
    ];
    if (chips.isEmpty) return const SizedBox.shrink();
    final chipTheme = ChipTheme.of(context);
    final scheme = Theme.of(context).colorScheme;
    final shape = StadiumBorder(
      side: chipTheme.side ?? BorderSide(color: scheme.outlineVariant),
    );
    return Padding(
      padding: const EdgeInsetsDirectional.only(
        start: editorContentInset,
        top: 4,
        bottom: 4,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final chip in chips)
            Semantics(
              label: chip.task.status == TaskStatus.done
                  ? null
                  : tr(context, "Waiting on {0}", [
                      briefTaskLabel(chip.task.text),
                    ]),
              // Full width, so every Remove sits on the brief's right column
              // (centred editorTrailingColumn / 2 from the fields' edge), the
              // same as the input rows.
              child: SizedBox(
                height: 48,
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: DecoratedBox(
                          decoration: ShapeDecoration(
                            shape: shape,
                            color: chipTheme.backgroundColor,
                          ),
                          child: Row(
                            children: [
                              const SizedBox(width: 12),
                              Icon(
                                chip.task.status == TaskStatus.done
                                    ? Icons.check_circle_rounded
                                    : Icons.radio_button_unchecked_rounded,
                                size: 18,
                                color: chip.task.status == TaskStatus.done
                                    ? mutedInk
                                    : amber,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  briefTaskLabel(chip.task.text),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(context).textTheme.labelLarge
                                      ?.copyWith(
                                        color:
                                            chip.task.status == TaskStatus.done
                                            ? mutedInk
                                            : null,
                                        decoration:
                                            chip.task.status == TaskStatus.done
                                            ? TextDecoration.lineThrough
                                            : null,
                                        decorationColor: mutedInk,
                                      ),
                                ),
                              ),
                              const SizedBox(width: editorTrailingColumn),
                            ],
                          ),
                        ),
                      ),
                    ),
                    PositionedDirectional(
                      end: 0,
                      top: 0,
                      bottom: 0,
                      width: editorTrailingColumn,
                      child: _RemoveButton(onPressed: () => onRemove(chip.id)),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Remove, centred on the brief's right column.
class _RemoveButton extends StatelessWidget {
  const _RemoveButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: tr(context, "Remove"),
    onPressed: onPressed,
    icon: const Icon(Icons.close, size: 20),
  );
}

class _DependencyPicker extends StatelessWidget {
  const _DependencyPicker({required this.choices});

  final List<DatedTask> choices;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: BoxConstraints(
      maxHeight: MediaQuery.sizeOf(context).height * .7,
    ),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
          child: Text(
            tr(context, "Depends on"),
            style: Theme.of(context).textTheme.titleLarge,
          ),
        ),
        Flexible(
          child: ListView.builder(
            shrinkWrap: true,
            padding: const EdgeInsets.only(bottom: 16),
            itemCount: choices.length,
            itemBuilder: (context, index) {
              final row = choices[index];
              return ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 24),
                title: Text(
                  briefTaskLabel(row.task.text),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                subtitle: Text(dayLabel(row.date)),
                onTap: () => Navigator.pop(context, row.task.id),
              );
            },
          ),
        ),
      ],
    ),
  );
}
