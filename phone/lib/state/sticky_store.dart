import '../interface_locale.dart';

import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';

import '../models/models.dart';
import '../models/goal_progress.dart';
import '../models/workflow.dart';
import '../models/project_plan.dart';
import '../models/project_match.dart';
import '../services/album_history.dart';
import '../services/persistence.dart';
import '../services/sync_merge.dart' show canonicalJson;

part 'ideas.dart';

class StickyStore extends ChangeNotifier {
  final StatePersistence persistence;
  final CredentialStore credentials;
  late final albumHistory = AlbumHistory(persistence);
  Map<String, List<Task>> days = {};
  Goals goals = Goals();
  List<NotebookIdea> _ideas = [];
  Object? _unreadableIdeas;
  Map<String, RoutineSchedule> routineSchedules = {};
  String? routineError;
  Object? _routineRaw;
  FocusState focus = FocusState();
  Preferences preferences = Preferences();
  Map<String, dynamic> syncMetadata = {};
  String selectedDate = dateKey(DateTime.now());
  String _today = dateKey(DateTime.now());
  String? saveError;
  String? loadError;

  /// The save before the current one can be opened instead of an unreadable
  /// notebook. Nothing is replaced until the person chooses it.
  bool previousReadable = false;
  String? notice;
  bool ready = false;
  int revision = 0;
  Future<void> _writing = Future.value();
  VoidCallback? _undo;
  String? _undoLabel;

  /// Counts each new Undo, so a second "Task completed" shows its receipt again.
  int undoSerial = 0;
  String? get undoLabel => _undoLabel;
  set undoLabel(String? value) {
    _undoLabel = value;
    if (value != null) undoSerial++;
  }

  bool _disposed = false;
  StickyStore({required this.persistence, required this.credentials});

  Future<void> initialize() async {
    try {
      final data = await persistence.load();
      if (data != null) {
        _load(data);
        revision++;
      }
      if (persistence is FilePersistence) {
        notice = (persistence as FilePersistence).recoveryNotice;
      }
      ready = true;
      loadError = null;
      previousReadable = false;
      if (_materializeRoutines()) changed();
    } catch (_) {
      // An unreadable store is never treated as an empty notebook.
      loadError = ui(
        "Your saved notebook could not be read. Your files have not been replaced. Retry or restore an exported backup.",
      );
      previousReadable = await _readablePrevious() != null;
    }
    _notify();
  }

  Future<Map<String, dynamic>?> _readablePrevious() async {
    final source = persistence;
    if (source is! PreviousPersistence) return null;
    try {
      final data = await (source as PreviousPersistence).loadPrevious();
      if (data == null) return null;
      // Parse into a scratch store; a failure must not touch this one.
      StickyStore(persistence: MemoryPersistence(), credentials: credentials)
        .._load(data)
        ..dispose();
      return data;
    } catch (_) {
      return null;
    }
  }

  /// Opens the previous readable save. The unreadable file is kept beside it.
  Future<void> openPrevious() async {
    if (ready || await _readablePrevious() == null) return;
    await (persistence as PreviousPersistence).adoptPrevious();
    await initialize();
    if (!ready) return;
    notice = ui(
      "Recovered the previous local save. The unreadable file was kept for recovery.",
    );
    _notify();
  }

  void _load(Map<String, dynamic> j) {
    if (j['schemaVersion'] != 1) {
      throw FormatException(ui("Unsupported notebook version"));
    }
    final parsed = <String, List<Task>>{};
    for (final entry in object(j['days']).entries) {
      parseDate(entry.key);
      final value = entry.value;
      if (value is! List) throw FormatException(ui("Invalid date tasks"));
      parsed[entry.key] = _parseTasks(value);
    }
    final parsedGoals = Goals.fromJson(object(j['goals'] ?? {}));
    final parsedFocus = FocusState.fromJson(object(j['focus'] ?? {}));
    final parsedPrefs = Preferences.fromJson(object(j['preferences'] ?? {}));
    final parsedSyncMetadata = object(j['syncMetadata'] ?? {});
    final rawSchedules = j['routineSchedules'];
    final schedules = <String, RoutineSchedule>{};
    String? scheduleError;
    try {
      for (final entry in object(rawSchedules ?? {}).entries) {
        schedules[entry.key] = RoutineSchedule.fromJson(object(entry.value));
      }
    } catch (_) {
      scheduleError =
          'Routine schedules need recovery. Existing data has been kept.';
      schedules.clear();
    }
    _routineRaw = rawSchedules;
    _readIdeas(j['ideas']);
    routineError = scheduleError;
    routineSchedules = schedules;
    days = parsed;
    goals = parsedGoals;
    focus = parsedFocus;
    preferences = parsedPrefs;
    syncMetadata = parsedSyncMetadata;
  }

  List<Task> _parseTasks(List<dynamic> value) {
    final parsed = value.map((v) => Task.fromJson(object(v))).toList();
    final ids = <String>{};
    for (final task in parsed.expand((t) => t.flattened)) {
      if (!ids.add(task.id)) {
        throw FormatException(ui("Duplicate task IDs in a day"));
      }
    }
    return parsed;
  }

  Map<String, dynamic> toJson({bool includeSyncMetadata = true}) => {
    'schemaVersion': 1,
    'days': days.map((k, v) => MapEntry(k, v.map((t) => t.toJson()).toList())),
    'goals': goals.toJson(),
    if (_unreadableIdeas != null || _ideas.isNotEmpty)
      'ideas': _unreadableIdeas ?? _ideas.map((idea) => idea.toJson()).toList(),
    'routineSchedules': routineError != null
        ? _routineRaw
        : routineSchedules.map(
            (id, schedule) => MapEntry(id, schedule.toJson()),
          ),
    'focus': focus.toJson(),
    'preferences': preferences.toJson(),
    if (includeSyncMetadata) 'syncMetadata': syncMetadata,
  };
  String exportJson() =>
      const JsonEncoder.withIndent('  ')
          .convert(toJson(includeSyncMetadata: false));
  Future<void> importJson(String value) async {
    if (value.length > 20 * 1024 * 1024) {
      throw FormatException(ui("Backup exceeds 20 MB"));
    }
    final j = object(jsonDecode(value));
    final old = toJson();
    _load(j);
    // Restore keeps this device's account settings, never imported
    // credentials. Sync baselines are cleared so the next sync compares the
    // restored notebook with the cloud: newer cloud days download and
    // differences become conflicts to review, never silent deletions.
    syncMetadata = object(old['syncMetadata'] ?? {});
    for (final key in syncMetadata.keys.toList()) {
      final value = syncMetadata[key];
      if (!key.startsWith('account:') || value is! Map) continue;
      syncMetadata[key] = {
        ...Map<String, dynamic>.from(value),
        'baseline': <String, dynamic>{},
        'pending': <String, dynamic>{},
      };
    }
    ready = true;
    loadError = null;
    _undo = null;
    undoLabel = null;
    changed();
    await flush();
  }

  void changed() {
    if (!ready || loadError != null) {
      // Never write defaults over a notebook that could not be read.
      _notify();
      return;
    }
    _materializeRoutines();
    revision++;
    // One encode on the UI isolate is the immutable snapshot. A file store
    // validates and writes it in the background; only a changed save state
    // rebuilds the notebook again.
    final encoded = jsonEncode(toJson());
    final target = persistence;
    _writing = _writing.then((_) async {
      final before = saveError;
      try {
        if (target is EncodedPersistence) {
          await (target as EncodedPersistence).saveEncoded(encoded);
        } else {
          await target.save(object(jsonDecode(encoded)));
        }
        saveError = null;
      } catch (_) {
        saveError = ui(
          "Changes are only on this screen. Retry saving before closing the app.",
        );
      }
      if (saveError != before) _notify();
    });
    _notify();
  }

  int _fingerprintRevision = -1;
  String _fingerprint = '';

  /// Canonical sync records for the current revision, computed at most once
  /// per change instead of on every listener and rebuild.
  String get syncFingerprint {
    if (_fingerprintRevision != revision) {
      _fingerprint = canonicalJson(syncRecords(focusDetails: true));
      _fingerprintRevision = revision;
    }
    return _fingerprint;
  }

  Future<void> flush() async {
    await _writing;
    if (saveError != null) throw StateError(saveError!);
  }

  Future<void> refreshNotebook() async {
    final before = revision;
    await flush();
    final snapshot = await persistence.load();
    if (_disposed || revision != before || snapshot == null) return;
    // Keep task objects and the local undo entry when disk already matches.
    if (jsonEncode(snapshot) == jsonEncode(toJson())) return;
    _load(snapshot);
    _undo = null;
    undoLabel = null;
    revision++;
    _notify();
  }

  Future<void> retrySave() async {
    changed();
    await _writing;
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  String get today => _today;
  void refreshClock([DateTime? now]) {
    final next = dateKey(now ?? DateTime.now());
    if (next != _today) {
      if (selectedDate == _today) selectedDate = next;
      _today = next;
      if (_materializeRoutines()) changed();
      _notify();
    }
  }

  bool _materializeRoutines() {
    if (!ready || routineError != null) return false;
    var updated = false;
    for (final goal in goals.recurring) {
      final schedule = routineSchedules[goal.id];
      if (schedule == null || schedule.next(today) != today) continue;
      final id = routineTaskId(goal.id, today);
      if (!days.values
          .expand((list) => list)
          .expand((task) => task.flattened)
          .any((task) => task.id == id)) {
        (days[today] ??= []).add(Task(id: id, text: goal.text));
      }
      // Task and occurrence marker are saved atomically in the same notebook snapshot.
      schedule.handledThrough = today;
      updated = true;
    }
    return updated;
  }

  void configureRoutine(String id, String cadence) {
    if (routineError != null) throw StateError(routineError!);
    if (!['manual', 'daily', 'weekdays', 'weekly'].contains(cadence)) return;
    final handled = routineSchedules[id]?.handledThrough;
    routineSchedules[id] = RoutineSchedule(
      cadence: cadence,
      anchor: today,
      handledThrough: handled != null && handled.compareTo(today) > 0
          ? today
          : handled,
    );
    changed();
  }

  void pauseRoutine(String id) {
    final schedule = routineSchedules[id];
    if (schedule == null || routineError != null) return;
    schedule.paused = !schedule.paused;
    changed();
  }

  void skipRoutine(String id) {
    final schedule = routineSchedules[id];
    final next = schedule?.next(today);
    if (next == null || routineError != null) return;
    schedule!.handledThrough = next;
    changed();
  }

  void selectDate(String value) {
    parseDate(value);
    selectedDate = value;
    _undo = null;
    undoLabel = null;
    _notify();
  }

  List<Task> tasksFor(String date) => days[date] ?? [];
  List<DatedTask> get selectedTasks =>
      tasksFor(selectedDate).map((t) => DatedTask(selectedDate, t)).toList();
  List<DatedTask> get earlierTasks {
    if (selectedDate != _today) return [];
    final keys = days.keys.where((d) => d.compareTo(_today) < 0).toList()
      ..sort((a, b) => b.compareTo(a));
    return [
      for (final d in keys)
        for (final t in days[d]!)
          if (!t.closed) DatedTask(d, t),
    ];
  }

  List<DatedTask> historicalSteps(String date, Task task) {
    final matches = <DatedTask>[];
    final normalized = task.text.trim().toLowerCase();
    final goalId = goalIdForTask(task);
    // One pass resolves every root's project; asking goalIdForTask per root
    // rescanned the whole notebook for each earlier task.
    final index = _goalIndex();
    for (final entry in days.entries) {
      if (entry.key.compareTo(date) >= 0) continue;
      for (final root in entry.value) {
        if ((_ownGoalId(root, index.steps) ?? index.byId[root.id]) == goalId &&
            (root.id == task.id ||
                (root.goalStepId == task.goalStepId &&
                    root.text.trim().toLowerCase() == normalized))) {
          matches.addAll(
            root.subtasks.map((step) => DatedTask(entry.key, step)),
          );
        }
      }
    }
    matches.sort((a, b) => b.date.compareTo(a.date));
    return matches;
  }

  List<DatedTask> get planningTasks =>
      [...selectedTasks, ...earlierTasks].where((t) => !t.task.closed).toList();
  Task? findTask(String date, String id) {
    for (final task in tasksFor(date)) {
      final found = task.find(id);
      if (found != null) return found;
    }
    return null;
  }

  GoalItem? findGoal(String id) =>
      goals.targets.where((goal) => goal.id == id).firstOrNull;

  String? _ownGoalId(Task task, [Map<String, String>? planSteps]) {
    if (task.goalId != null) return task.goalId;
    if (planSteps != null) return planSteps[task.id];
    // The stable task ID also recovers provenance after a legacy client move.
    for (final goal in goals.targets) {
      if (goal.plan.any((step) => step.id == task.id)) return goal.id;
    }
    return null;
  }

  /// The same answers as [goalIdForTask] for every task ID, in one pass:
  /// the first non-null project found for that ID in notebook order.
  ({Map<String, String> steps, Map<String, String> byId}) _goalIndex() {
    final steps = <String, String>{};
    for (final goal in goals.targets) {
      for (final step in goal.plan) {
        steps.putIfAbsent(step.id, () => goal.id);
      }
    }
    final byId = <String, String>{};
    void visit(Task task, String? inherited) {
      final goalId = _ownGoalId(task, steps) ?? inherited;
      if (goalId != null) byId.putIfAbsent(task.id, () => goalId);
      for (final child in task.subtasks) {
        visit(child, goalId);
      }
    }

    for (final root in days.values.expand((list) => list)) {
      visit(root, null);
    }
    return (steps: steps, byId: byId);
  }

  int _viewIndexRevision = -1;
  ({Map<String, String> steps, Map<String, String> byId})? _viewIndex;

  /// [goalIdForTask] for drawing: one notebook pass per revision instead of
  /// one per row on every rebuild. Changes keep using the exact lookup.
  String? goalIdForView(Task task) {
    if (_viewIndexRevision != revision || _viewIndex == null) {
      _viewIndex = _goalIndex();
      _viewIndexRevision = revision;
    }
    final index = _viewIndex!;
    return _ownGoalId(task, index.steps) ?? index.byId[task.id];
  }

  String? goalIdForTask(Task task) {
    final own = _ownGoalId(task);
    if (own != null) return own;
    String? visit(Task candidate, String? inherited) {
      final goalId = _ownGoalId(candidate) ?? inherited;
      if (identical(candidate, task) || candidate.id == task.id) return goalId;
      for (final child in candidate.subtasks) {
        final found = visit(child, goalId);
        if (found != null) return found;
      }
      return null;
    }

    for (final root in days.values.expand((list) => list)) {
      final found = visit(root, null);
      if (found != null) return found;
    }
    return null;
  }

  List<DatedTask> goalStepTasks(String goalId, String stepId) {
    final matches = <DatedTask>[];
    for (final entry in days.entries) {
      for (final task in entry.value.expand((root) => root.flattened)) {
        if ((task.goalId == goalId && task.goalStepId == stepId) ||
            (task.goalStepId == null &&
                task.id == stepId &&
                (task.goalId == null || task.goalId == goalId))) {
          matches.add(DatedTask(entry.key, task));
        }
      }
    }
    matches.sort((a, b) {
      final state = (a.task.closed ? 1 : 0).compareTo(b.task.closed ? 1 : 0);
      return state != 0 ? state : a.date.compareTo(b.date);
    });
    return matches;
  }

  GoalProgress goalProgress(GoalItem goal) {
    final byStep = {for (final step in goal.plan) step.id: <DatedTask>[]};
    // One archive pass per goal, even when the plan contains many steps.
    for (final entry in days.entries) {
      for (final task in entry.value.expand((root) => root.flattened)) {
        final matches = byStep[task.goalStepId ?? task.id];
        if (matches != null &&
            (task.goalId == goal.id ||
                (task.goalId == null && task.goalStepId == null))) {
          matches.add(DatedTask(entry.key, task));
        }
      }
    }
    return GoalProgress(
      goal,
      goal.plan
          .map((step) => GoalStepProgress(step, byStep[step.id]!))
          .toList(),
    );
  }

  List<DatedTask> tasksForGoal(String goalId, {String? from, String? until}) {
    final matches = <DatedTask>[];
    void visit(String date, Task task, String? parentGoal) {
      final linkedGoal = _ownGoalId(task) ?? parentGoal;
      // A root and its descendants are one unit of work for goal totals.
      if (linkedGoal == goalId && parentGoal != goalId) {
        matches.add(DatedTask(date, task));
      }
      for (final child in task.subtasks) {
        visit(date, child, linkedGoal);
      }
    }

    for (final entry in days.entries) {
      if (from != null && entry.key.compareTo(from) < 0) continue;
      if (until != null && entry.key.compareTo(until) > 0) continue;
      for (final root in entry.value) {
        visit(entry.key, root, null);
      }
    }
    matches.sort((a, b) => b.date.compareTo(a.date));
    return matches;
  }

  GoalItem _editableGoal(String id) {
    if (!ready) throw StateError(ui("Notebook is loading"));
    final goal = findGoal(id);
    if (goal == null) throw StateError(ui("This goal was removed."));
    if (goal.done) {
      throw StateError(ui("Reopen this goal before changing its plan."));
    }
    return goal;
  }

  void addGoalSteps(String goalId, List<String> texts, {String? fingerprint}) {
    final goal = _editableGoal(goalId);
    if (fingerprint != null && jsonEncode(goal.toJson()) != fingerprint) {
      throw StateError(ui("This goal changed. Generate a fresh plan."));
    }
    final known = goal.plan.map((step) => step.text.trim()).toSet();
    final additions = <GoalPlanStep>[];
    for (final raw in texts) {
      final text = raw.trim();
      if (text.isEmpty || text.length > 5000) {
        throw ArgumentError(ui("Steps must contain 1–5,000 characters."));
      }
      if (known.add(text)) additions.add(GoalPlanStep(text: text));
    }
    if (goal.plan.length + additions.length > 200) {
      throw StateError(ui("A goal can contain up to 200 steps."));
    }
    if (additions.isEmpty) return;
    goal.plan.addAll(additions);
    changed();
  }

  void updateGoalStep(String goalId, String stepId, String text) {
    final goal = _editableGoal(goalId);
    final step = goal.plan.where((step) => step.id == stepId).firstOrNull;
    if (step == null) throw StateError(ui("This step was removed."));
    if (goalStepTasks(goalId, stepId).isNotEmpty) {
      throw StateError(ui("Edit this step in its daily task."));
    }
    if (text.trim().isEmpty || text.trim().length > 5000) {
      throw ArgumentError(ui("Steps must contain 1–5,000 characters."));
    }
    step.text = text.trim();
    changed();
  }

  void removeGoalStep(String goalId, String stepId) {
    final goal = _editableGoal(goalId);
    final index = goal.plan.indexWhere((step) => step.id == stepId);
    if (index < 0) return;
    final linked = [
      for (final dated in goalStepTasks(goalId, stepId))
        (
          task: dated.task,
          goalId: dated.task.goalId,
          stepId: dated.task.goalStepId,
        ),
    ];
    for (final entry in linked) {
      entry.task.goalId = goalId;
      entry.task.goalStepId = null;
    }
    final removed = goal.plan.removeAt(index);
    _undo = () {
      if (goal.plan.any((step) => step.id == stepId)) return;
      goal.plan.insert(min(index, goal.plan.length), removed);
      for (final entry in linked) {
        entry.task.goalId = entry.goalId;
        entry.task.goalStepId = entry.stepId;
      }
    };
    undoLabel = ui("Step deleted");
    changed();
  }

  /// Removes a goal or routine at once; Undo puts it back where it was.
  void deleteGoal(String id, {bool routine = false}) {
    final list = routine ? goals.recurring : goals.targets;
    final index = list.indexWhere((goal) => goal.id == id);
    if (index < 0) return;
    final removed = list.removeAt(index);
    _undo = () {
      final current = routine ? goals.recurring : goals.targets;
      if (current.any((goal) => goal.id == id)) return;
      current.insert(min(index, current.length), removed);
    };
    undoLabel = routine ? ui("Routine deleted") : ui("Goal deleted");
    changed();
  }

  int scheduleGoalSteps(String goalId, Iterable<String> stepIds, String date) {
    final goal = _editableGoal(goalId);
    if (!RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(goalId)) {
      throw StateError(
        ui(
          "This older goal cannot be linked safely. Create a new goal before scheduling its steps.",
        ),
      );
    }
    parseDate(date);
    final selected = stepIds.toSet();
    if (!selected.every((id) => goal.plan.any((step) => step.id == id))) {
      throw StateError(
        ui("The selected plan changed. Select the steps again."),
      );
    }
    final additions = <Task>[];
    for (final step in goal.plan.where((step) => selected.contains(step.id))) {
      if (goalStepTasks(goalId, step.id).isNotEmpty) continue;
      if (days.values
          .expand((list) => list)
          .expand((root) => root.flattened)
          .any((task) => task.id == step.id)) {
        throw StateError(
          ui(
            "A task with this identity already exists. No steps were scheduled.",
          ),
        );
      }
      additions.add(
        Task(id: step.id, text: step.text, goalId: goalId, goalStepId: step.id),
      );
    }
    if (additions.isEmpty) return 0;
    (days[date] ??= []).addAll(additions);
    // All selected tasks and their links share one atomic notebook snapshot.
    _undo = null;
    undoLabel = null;
    changed();
    return additions.length;
  }

  String projectFingerprint(String goalId) => jsonEncode({
    'goal': findGoal(goalId)?.toJson(),
    'days': days.map(
      (date, tasks) =>
          MapEntry(date, tasks.map((task) => task.toJson()).toList()),
    ),
  });

  void assignProject(String date, String taskId, String goalId) {
    final goal = _editableGoal(goalId);
    if (!RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(goal.id)) {
      throw StateError(
        ui("Create a new project before linking this older goal."),
      );
    }
    final task = findTask(date, taskId);
    if (task == null) throw StateError(ui("This task was moved or removed."));
    final oldGoal = goalIdForTask(task);
    if (oldGoal == goalId) return;
    // Preserve distinct projects explicitly assigned to descendants.
    void assign(Task item) {
      if (item != task && item.goalId != null && item.goalId != oldGoal) return;
      item.goalId = goalId;
      item.goalStepId = null;
      for (final child in item.subtasks) {
        assign(child);
      }
    }

    assign(task);
    _undo = null;
    undoLabel = null;
    changed();
  }

  int applyProjectPlan(
    String goalId,
    List<ProjectAction> actions,
    ProjectWindow window,
    String fingerprint,
  ) {
    final goal = _editableGoal(goalId);
    if (projectFingerprint(goalId) != fingerprint) {
      throw StateError(
        ui("Project or daily work changed. Generate a fresh proposal."),
      );
    }
    if (!RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(goal.id)) {
      throw StateError(
        ui("Create a new project before scheduling this older goal."),
      );
    }
    final scheduled = goal.plan
        .where((step) => goalStepTasks(goalId, step.id).isNotEmpty)
        .map((step) => step.id)
        .toSet();
    validateProjectActions(actions, goal, scheduled, window);
    final linkedText = tasksForGoal(goalId)
        .map((row) => row.task.text.trim().toLowerCase())
        .toSet();
    if (actions.any(
      (action) => linkedText.contains(action.text.trim().toLowerCase()),
    )) {
      throw StateError(
        ui(
          "This work already belongs to the project. Edit its existing daily task instead.",
        ),
      );
    }
    final additions = actions.where((action) => action.stepId == null).length;
    if (goal.plan.length + additions > 200) {
      throw StateError(ui("A project can contain up to 200 steps."));
    }
    final allIds = days.values
        .expand((list) => list)
        .expand((task) => task.flattened)
        .map((task) => task.id)
        .toSet();
    for (final action in actions) {
      final id = action.stepId ?? action.id;
      if (!RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(id) ||
          allIds.contains(id)) {
        throw StateError(
          ui("A task with this identity already exists. No plan was applied."),
        );
      }
    }
    // Validate the entire batch first, then save steps and all dates atomically.
    for (final action in actions) {
      final id = action.stepId ?? action.id;
      if (action.stepId == null) {
        goal.plan.add(GoalPlanStep(id: id, text: action.text.trim()));
      } else {
        goal.plan.firstWhere((step) => step.id == id).text = action.text.trim();
      }
      (days[action.date] ??= []).add(
        Task(id: id, text: action.text.trim(), goalId: goalId, goalStepId: id),
      );
    }
    _undo = null;
    undoLabel = null;
    changed();
    return actions.length;
  }

  List<Task>? _siblings(String date, String id) {
    List<Task>? search(List<Task> list) {
      if (list.any((t) => t.id == id)) return list;
      for (final t in list) {
        final found = search(t.subtasks);
        if (found != null) return found;
      }
      return null;
    }

    return search(tasksFor(date));
  }

  void _normalizeParents(List<Task> tasks) {
    for (final t in tasks) {
      _normalizeParents(t.subtasks);
      if (t.subtasks.isEmpty || t.status == TaskStatus.stopped) continue;
      if (t.subtasks.every((s) => s.status == TaskStatus.done)) {
        if (t.finish?.doneWhen?.trim().isNotEmpty == true &&
            t.status != TaskStatus.done) {
          t.status = TaskStatus.partial;
          t.finish!.reviewReady = true;
        } else {
          t.status = TaskStatus.done;
        }
      } else if (t.status == TaskStatus.done ||
          t.subtasks.any((s) => s.status == TaskStatus.done)) {
        t.status = TaskStatus.partial;
        t.finish?.reviewReady = false;
      }
    }
  }

  Task addTask(String text, {String? date, String? parentId}) {
    if (!ready) throw StateError(ui("Notebook is loading"));
    final normalized = text.trim();
    if (normalized.isEmpty) throw ArgumentError(ui("Write a task first"));
    _checkTaskText(normalized);
    final d = date ?? selectedDate;
    final task = Task(text: normalized);
    if (parentId == null) {
      task.goalId = captureProject(normalized, goals.targets);
      (days[d] ??= []).add(task);
    } else {
      final parent = findTask(d, parentId);
      if (parent == null || parent.status == TaskStatus.stopped) {
        throw StateError(ui("This task is no longer available"));
      }
      if (_depthOf(d, parentId) + 1 > maxStepDepth) {
        throw StateError(ui("Steps can be nested up to 12 levels."));
      }
      task.goalId = goalIdForTask(parent);
      parent.subtasks.add(task);
      if (parent.status == TaskStatus.done) parent.status = TaskStatus.partial;
      parent.finish?.reviewReady = false;
    }
    changed();
    return task;
  }

  void _checkTaskText(String text) {
    if (text.length > maxTaskTextLength) {
      throw ArgumentError(ui("Keep each task under 5,000 characters."));
    }
  }

  int _depthOf(String date, String id) {
    int? visit(List<Task> list, int depth) {
      for (final t in list) {
        if (t.id == id) return depth;
        final found = visit(t.subtasks, depth + 1);
        if (found != null) return found;
      }
      return null;
    }

    return visit(tasksFor(date), 0) ?? 0;
  }

  /// Validates imported or generated tasks against the sync limits.
  void checkTasksForStorage(List<Task> tasks) {
    void visit(List<Task> list, int depth) {
      if (depth > maxStepDepth) {
        throw StateError(ui("Steps can be nested up to 12 levels."));
      }
      for (final t in list) {
        _checkTaskText(t.text);
        visit(t.subtasks, depth + 1);
      }
    }

    visit(tasks, 0);
  }

  /// Saves the task editor's fields with an Undo that restores the title,
  /// outcome, deadline and brief as they were. A null [outcome] or brief
  /// field keeps what is stored, such as a draft that arrived meanwhile.
  void editTaskDetails(
    String date,
    String id, {
    required String text,
    required String? outcome,
    required String? due,
    BriefEdit? brief,
  }) {
    final before = findTask(date, id)?.clone();
    // Check every brief text before anything changes, so a long input never
    // leaves half an edit behind.
    for (final value in [
      brief?.outcome,
      brief?.deliverable,
      ...?brief?.inputs?.map((input) => input.text),
    ]) {
      if (value != null && value.trim().isNotEmpty) {
        _checkTaskText(value.trim());
      }
    }
    // The shared contract's list limits; the editor stops adding at them.
    if ((brief?.inputs?.length ?? 0) > briefListLimit ||
        (brief?.dependsOn?.toSet().length ?? 0) > briefListLimit) {
      throw ArgumentError(ui("Invalid text"));
    }
    updateTask(
      date,
      id,
      text: text,
      outcome: outcome ?? before?.finish?.doneWhen ?? '',
      due: due,
      updateFinish: true,
    );
    if (brief != null && !brief.isEmpty) {
      _applyBrief(findTask(date, id)!, brief);
    }
    if (before == null) return;
    _undo = () {
      final current = findTask(date, id);
      if (current == null) return;
      current.text = before.text;
      current.finish = before.finish;
    };
    undoLabel = ui("Task edited");
    changed();
  }

  void _applyBrief(Task task, BriefEdit edit) {
    final finish = task.finish ??= FinishPromise();
    final brief = finish.brief?.copy() ?? TaskBrief();
    String? clean(String value) {
      final text = value.trim();
      if (text.isEmpty) return null;
      _checkTaskText(text);
      return text;
    }

    if (edit.outcome != null) brief.outcome = clean(edit.outcome!);
    if (edit.deliverable != null) {
      brief.deliverable = clean(edit.deliverable!);
    }
    if (edit.inputs != null) {
      brief.inputs = [
        for (final input in edit.inputs!)
          if (clean(input.text) case final text?)
            BriefInput(
              id: input.id,
              text: text,
              done: input.done,
              extra: input.extra,
            ),
      ];
    }
    if (edit.dependsOn != null) {
      brief.dependsOn = [
        for (final other in edit.dependsOn!.toSet())
          if (other != task.id) other,
      ];
    }
    // A brief this client could not read is replaced by the edited one.
    finish.extra.remove('brief');
    finish.brief = brief.isEmpty ? null : brief;
  }

  /// The newest stored copy of a task on any day, for dependencies.
  Task? taskById(String id) {
    final dates = days.keys.toList()..sort((a, b) => b.compareTo(a));
    for (final date in dates) {
      final found = findTask(date, id);
      if (found != null) return found;
    }
    return null;
  }

  /// Open tasks [id] can depend on: never itself, its own steps or the tasks
  /// it belongs to. Newest day first, one entry per task.
  List<DatedTask> dependencyChoices(String date, String id) {
    final own = findTask(date, id);
    final seen = <String>{};
    final rows = <DatedTask>[];
    for (final row in archiveRows(days)) {
      final task = row.task;
      if (task.closed ||
          task.id == id ||
          own?.find(task.id) != null ||
          task.find(id) != null ||
          !seen.add(task.id)) {
        continue;
      }
      rows.add(DatedTask(row.date, task));
    }
    return rows;
  }

  final _briefDrafts = <String>{};

  /// Why the last brief draft for a task failed, shown on its brief until
  /// the next try.
  final briefErrors = <String, Object>{};

  bool draftingBrief(String date, String id) =>
      _briefDrafts.contains('$date/$id');

  /// Drafts a brief outside the editor, so closing it keeps the result. Only
  /// fields still empty when the answer arrives are filled, with Undo; a task
  /// deleted meanwhile gets nothing and no error.
  Future<void> draftBrief(
    String date,
    String id,
    Future<BriefDraft> Function(Task original) request,
  ) async {
    final key = '$date/$id';
    final task = findTask(date, id);
    if (task == null || !_briefDrafts.add(key)) return;
    briefErrors.remove(key);
    _notify();
    try {
      final draft = await request(task.clone());
      if (_disposed) return;
      final current = findTask(date, id);
      if (current == null) return;
      bool empty(String? value) => value?.trim().isEmpty ?? true;
      String? fill(String? value) {
        final text = value?.trim() ?? '';
        if (text.isEmpty) return null;
        return text.length > maxTaskTextLength
            ? text.substring(0, maxTaskTextLength)
            : text;
      }

      final finish = current.finish ?? FinishPromise();
      final brief = finish.brief?.copy() ?? TaskBrief();
      // A brief this client cannot read is left alone.
      final readable = finish.extra['brief'] == null;
      final doneWhen = empty(finish.doneWhen) ? fill(draft.doneWhen) : null;
      final outcome = readable && empty(brief.outcome)
          ? fill(draft.outcome)
          : null;
      final deliverable = readable && empty(brief.deliverable)
          ? fill(draft.deliverable)
          : null;
      final inputs = readable && brief.inputs.isEmpty
          ? [
              for (final text in draft.inputs)
                if (fill(text) case final value?) BriefInput(text: value),
            ]
          : <BriefInput>[];
      if (doneWhen == null &&
          outcome == null &&
          deliverable == null &&
          inputs.isEmpty) {
        return;
      }
      if (doneWhen != null) finish.doneWhen = doneWhen;
      if (outcome != null) brief.outcome = outcome;
      if (deliverable != null) brief.deliverable = deliverable;
      if (inputs.isNotEmpty) brief.inputs = inputs;
      if (readable) finish.brief = brief.isEmpty ? null : brief;
      current.finish = finish;
      final added = {for (final input in inputs) input.id};
      // Undo takes back only what the draft wrote and nobody changed since.
      _undo = () {
        final latest = findTask(date, id)?.finish;
        if (latest == null) return;
        if (doneWhen != null && latest.doneWhen == doneWhen) {
          latest.doneWhen = null;
        }
        final b = latest.brief;
        if (b != null) {
          if (outcome != null && b.outcome == outcome) b.outcome = null;
          if (deliverable != null && b.deliverable == deliverable) {
            b.deliverable = null;
          }
          b.inputs.removeWhere(
            (input) => added.contains(input.id) && !input.done,
          );
          if (b.isEmpty) latest.brief = null;
        }
      };
      undoLabel = ui("Brief drafted");
      changed();
    } catch (error) {
      if (_disposed) return;
      briefErrors[key] = error;
    } finally {
      _briefDrafts.remove(key);
      _notify();
    }
  }

  void dismissBriefError(String date, String id) {
    if (briefErrors.remove('$date/$id') != null) _notify();
  }

  void updateTask(
    String date,
    String id, {
    String? text,
    TaskStatus? status,
    String? outcome,
    String? due,
    bool updateFinish = false,
  }) {
    final task = findTask(date, id);
    if (task == null) {
      if (text != null || updateFinish) {
        throw StateError(ui("This task is no longer available"));
      }
      return;
    }
    if (text != null && text.trim().isNotEmpty) _checkTaskText(text.trim());
    if (status != null && status != task.status) {
      _rememberStatuses(date, id, status);
    }
    if (text != null && text.trim().isNotEmpty) task.text = text.trim();
    if (status == TaskStatus.done) {
      task.completeTree();
      task.finish?.reviewReady = false;
    } else if (status != null) {
      task.status = status;
      if (status == TaskStatus.stopped) task.finish?.reviewReady = false;
      if (status == TaskStatus.todo &&
          task.subtasks.isNotEmpty &&
          task.subtasks.every((s) => s.status == TaskStatus.done)) {
        // Reopening keeps finished steps; the latest one becomes open work.
        var leaf = task.subtasks.last;
        while (leaf.subtasks.isNotEmpty) {
          leaf = leaf.subtasks.last;
        }
        leaf.status = TaskStatus.todo;
        task.finish?.reviewReady = false;
      }
    }
    if (updateFinish) {
      final f = task.finish ?? FinishPromise();
      if (due != null && due.isNotEmpty) parseDate(due);
      final newDue = due?.isEmpty == true ? null : due;
      if (newDue != f.by) {
        f.originalBy ??= f.by ?? newDue;
        f.deadlineChanges.add({
          'from': f.by,
          'to': newDue,
          'at': DateTime.now().toUtc().toIso8601String(),
        });
        f.by = newDue;
      }
      f.doneWhen = outcome?.trim().isEmpty == true ? null : outcome?.trim();
      task.finish = f;
    }
    _normalizeParents(tasksFor(date));
    changed();
  }

  void deleteTask(String date, String id) {
    final list = _siblings(date, id);
    if (list == null) return;
    final index = list.indexWhere((t) => t.id == id);
    final deleted = list.removeAt(index).clone();
    final skipped =
        date == today && isRoutineTask(id, date) && !skippedRoutine(deleted);
    if (skipped) {
      (days[date] ??= []).add(
        Task(id: id, text: deleted.text)..status = TaskStatus.stopped,
      );
    }
    _undo = () {
      final current = findTask(date, id);
      if (current != null) {
        if (!skipped || !skippedRoutine(current)) return;
        _siblings(date, id)!.remove(current);
      }
      // A parent may have been removed after this deletion; preserve by restoring as a root.
      final destination = _locateList(date, list) ? list : (days[date] ??= []);
      destination.insert(min(index, destination.length), deleted);
      _normalizeParents(tasksFor(date));
    };
    undoLabel = skipped ? ui("Routine skipped for today") : ui("Task deleted");
    _normalizeParents(tasksFor(date));
    changed();
  }

  /// Completing a parent also completes its steps. Undo restores every
  /// status in the affected tree, without removing steps added since.
  void _rememberStatuses(String date, String id, TaskStatus next) {
    final root = tasksFor(date).where((t) => t.find(id) != null).firstOrNull;
    if (root == null) return;
    final before = <String, (TaskStatus, bool)>{};
    void collect(Task t) {
      before[t.id] = (t.status, t.finish?.reviewReady ?? false);
      t.subtasks.forEach(collect);
    }

    collect(root);
    _undo = () {
      final current = findTask(date, root.id);
      if (current == null) return;
      void restore(Task t) {
        final previous = before[t.id];
        if (previous != null) {
          t.status = previous.$1;
          t.finish?.reviewReady = previous.$2;
        }
        t.subtasks.forEach(restore);
      }

      restore(current);
    };
    undoLabel = switch (next) {
      TaskStatus.done => ui("Task completed"),
      TaskStatus.stopped => ui("Task stopped"),
      TaskStatus.todo => ui("Task reopened"),
      _ => ui("Status changed"),
    };
  }

  bool _locateList(String date, List<Task> candidate) {
    bool visit(List<Task> list) =>
        identical(list, candidate) || list.any((t) => visit(t.subtasks));
    return visit(tasksFor(date));
  }

  void undo() {
    final action = _undo;
    if (action == null) return;
    action();
    _undo = null;
    undoLabel = null;
    changed();
  }

  Task? _parentOf(String date, String id) {
    Task? search(List<Task> list) {
      for (final t in list) {
        if (t.subtasks.any((child) => child.id == id)) return t;
        final found = search(t.subtasks);
        if (found != null) return found;
      }
      return null;
    }

    return search(tasksFor(date));
  }

  /// The task directly above [id] in its own list, which Indent nests under.
  Task? taskAbove(String date, String id) {
    final list = _siblings(date, id);
    final index = list?.indexWhere((t) => t.id == id) ?? -1;
    if (index <= 0) return null;
    return list!
        .take(index)
        .toList()
        .reversed
        .where((t) => !skippedRoutine(t))
        .firstOrNull;
  }

  /// Whether [id] is a step that can move up a level.
  bool canOutdent(String date, String id) => _parentOf(date, id) != null;

  /// Whether [id], with all of its steps, may become the last step of
  /// [parentId]: never into itself or its own steps, never past
  /// [maxStepDepth], and never to the parent it already has.
  bool canNest(String date, String id, String parentId) {
    final task = findTask(date, id);
    final parent = findTask(date, parentId);
    if (task == null || parent == null || id == parentId) return false;
    if (task.find(parentId) != null) return false;
    if (parent.subtasks.any((t) => t.id == id)) return false;
    int height(Task t) =>
        t.subtasks.isEmpty ? 0 : 1 + t.subtasks.map(height).reduce(max);
    return _depthOf(date, parentId) + 1 + height(task) <= maxStepDepth;
  }

  /// One undo for a structural move: it restores the day only while the day
  /// is still exactly as the move left it, so later edits are never lost.
  void _rememberStructure(String date, String label, void Function() move) {
    final before = tasksFor(date).map((t) => t.clone()).toList();
    move();
    _normalizeParents(tasksFor(date));
    final after = jsonEncode(tasksFor(date).map((t) => t.toJson()).toList());
    _undo = () {
      if (jsonEncode(tasksFor(date).map((t) => t.toJson()).toList()) != after) {
        return;
      }
      days[date] = before;
    };
    undoLabel = label;
    changed();
  }

  /// Moves [id] and its steps to the end of [parentId]'s steps.
  void nestTask(String date, String id, String parentId) {
    if (!canNest(date, id, parentId)) {
      throw StateError(ui("This step cannot move there."));
    }
    _rememberStructure(date, ui("Step moved"), () {
      final task = findTask(date, id)!;
      _siblings(date, id)!.removeWhere((t) => t.id == id);
      findTask(date, parentId)!.subtasks.add(task);
    });
  }

  /// Makes [id] the last step of the task directly above it.
  void indentTask(String date, String id) {
    final above = taskAbove(date, id);
    if (above == null) return;
    nestTask(date, id, above.id);
  }

  /// Moves step [id] and its own steps up one level, right after its parent.
  void outdentTask(String date, String id) {
    final parent = _parentOf(date, id);
    if (parent == null) return;
    _rememberStructure(date, ui("Step moved"), () {
      final task = findTask(date, id)!;
      // Keep the project it had through its parent.
      task.goalId ??= goalIdForTask(task);
      parent.subtasks.removeWhere((t) => t.id == id);
      final list = _siblings(date, parent.id)!;
      list.insert(list.indexWhere((t) => t.id == parent.id) + 1, task);
    });
  }

  /// Where [id] lands when dropped in the gap below [rowId] (or above it,
  /// when [above]) at nesting [level]: the row's own level and below place
  /// it after the row or after the row's ancestor at that level; one deeper
  /// makes it the row's first step, or its last when [stepsShown] is false
  /// because the row's steps are folded. Null when the drop would change nothing,
  /// put a task inside its own steps, or nest deeper than [maxStepDepth].
  ({String? parentId, int index})? dropPlace(
    String date,
    String id,
    String rowId, {
    required int level,
    bool above = false,
    bool stepsShown = true,
  }) {
    final task = findTask(date, id);
    final row = findTask(date, rowId);
    if (task == null || row == null) return null;
    final depth = _depthOf(date, rowId);
    String? parentId;
    int index;
    if (rowId == id) {
      // Sliding sideways over its own row: left moves it out after the
      // ancestor at [level]; one right makes it the last step of the row
      // above it, as Indent does.
      if (level < depth && level >= 0) {
        var anchor = task;
        for (var d = depth; d > level; d--) {
          anchor = _parentOf(date, anchor.id)!;
        }
        parentId = _parentOf(date, anchor.id)?.id;
        index =
            _siblings(date, anchor.id)!.indexWhere((t) => t.id == anchor.id) +
            1;
      } else if (level == depth + 1) {
        final previous = taskAbove(date, id);
        if (previous == null) return null;
        parentId = previous.id;
        index = previous.subtasks.length;
      } else {
        return null;
      }
    } else if (task.find(rowId) != null) {
      return null;
    } else if (above) {
      if (level != depth) return null;
      parentId = _parentOf(date, rowId)?.id;
      index = _siblings(date, rowId)!.indexWhere((t) => t.id == rowId);
    } else if (level == depth + 1) {
      // Right below a row whose steps show, it is the first of them; under
      // a folded row it goes last, as Indent does.
      parentId = rowId;
      index = stepsShown ? 0 : row.subtasks.length;
    } else if (level >= 0 && level <= depth) {
      var anchor = row;
      for (var d = depth; d > level; d--) {
        anchor = _parentOf(date, anchor.id)!;
      }
      parentId = _parentOf(date, anchor.id)?.id;
      index =
          _siblings(date, anchor.id)!.indexWhere((t) => t.id == anchor.id) + 1;
    } else {
      return null;
    }
    if (parentId != null) {
      int height(Task t) =>
          t.subtasks.isEmpty ? 0 : 1 + t.subtasks.map(height).reduce(max);
      if (_depthOf(date, parentId) + 1 + height(task) > maxStepDepth) {
        return null;
      }
    }
    final from = _siblings(date, id)!.indexWhere((t) => t.id == id);
    if (_parentOf(date, id)?.id == parentId &&
        (index == from || index == from + 1)) {
      return null;
    }
    return (parentId: parentId, index: index);
  }

  /// Moves [id] with its steps to position [index] of [parentId]'s steps, or
  /// of the day's tasks when [parentId] is null. One undo restores it.
  void placeTask(
    String date,
    String id, {
    String? parentId,
    required int index,
  }) {
    final task = findTask(date, id);
    if (task == null) return;
    if (parentId != null &&
        (task.find(parentId) != null || findTask(date, parentId) == null)) {
      throw StateError(ui("This step cannot move there."));
    }
    _rememberStructure(
      date,
      ui(parentId == null ? "Task moved" : "Step moved"),
      () {
        // A step leaving its parent keeps the project it had through it.
        if (_parentOf(date, id) != null) task.goalId ??= goalIdForTask(task);
        final from = _siblings(date, id)!;
        final oldIndex = from.indexWhere((t) => t.id == id);
        final target = parentId == null
            ? days[date]!
            : findTask(date, parentId)!.subtasks;
        from.removeAt(oldIndex);
        var at = index;
        if (identical(from, target) && oldIndex < index) at--;
        target.insert(at.clamp(0, target.length), task);
      },
    );
  }

  void reorder(String date, String? parentId, int oldIndex, int newIndex) {
    final list = parentId == null
        ? days[date]
        : findTask(date, parentId)?.subtasks;
    if (list == null || oldIndex < 0 || oldIndex >= list.length) return;
    if (newIndex > oldIndex) newIndex--;
    final task = list.removeAt(oldIndex);
    list.insert(newIndex.clamp(0, list.length), task);
    changed();
  }

  void moveTask(String fromDate, String id, String toDate, {String? beforeId}) {
    parseDate(toDate);
    if (fromDate == toDate) return;
    final original = findTask(fromDate, id);
    final siblings = _siblings(fromDate, id);
    if (original == null || siblings == null) return;
    if (findTask(toDate, id) != null) {
      throw StateError(ui("This task already exists on the destination date"));
    }
    final destination = days[toDate] ??= [];
    Task? parent;
    for (final root in tasksFor(fromDate)) {
      for (final t in root.flattened) {
        if (t.subtasks.any((s) => s.id == id)) parent = t;
      }
    }
    final task = original.clone();
    task.goalId ??= goalIdForTask(original);
    final destinationIds = destination
        .expand((root) => root.flattened)
        .map((item) => item.id)
        .toSet();
    if (task.flattened.any((item) => destinationIds.contains(item.id))) {
      throw StateError(
        ui(
          "This task or one of its steps already exists on the destination date",
        ),
      );
    }
    // Copies retain identity across dates. A collision merges child moves instead of duplicating IDs.
    if (parent == null) {
      if (destination.any((t) => t.id == task.id)) {
        throw StateError(
          ui("This task already exists on the destination date"),
        );
      }
      final index = beforeId == null
          ? -1
          : destination.indexWhere((item) => item.id == beforeId);
      if (index < 0) {
        destination.add(task);
      } else {
        destination.insert(index, task);
      }
    } else {
      var target = destination
          .where(
            (t) =>
                t.id == parent!.id ||
                (t.text == parent.text &&
                    goalIdForTask(parent) == null &&
                    goalIdForTask(t) == null),
          )
          .firstOrNull;
      if (target == null) {
        target = Task(
          id: parent.id,
          text: parent.text,
          finish: parent.finish == null
              ? null
              : FinishPromise.fromJson(parent.finish!.toJson()),
          goalId: goalIdForTask(parent),
          goalStepId: parent.goalStepId,
        );
        destination.add(target);
      }
      if (!target.subtasks.any((t) => t.id == task.id)) {
        target.subtasks.add(task);
      }
      if (target.closed) target.status = TaskStatus.partial;
      target.finish?.reviewReady = false;
    }
    siblings.removeWhere((t) => t.id == id);
    _normalizeParents(tasksFor(fromDate));
    _undo = null;
    undoLabel = null;
    changed();
  }

  String carryDestination(String from) => from.compareTo(today) < 0
      ? today
      : dateKey(
          DateTime(
            parseDate(from).year,
            parseDate(from).month,
            parseDate(from).day + 1,
          ),
        );
  final _breakdowns = <String>{};

  /// Why the last step suggestion for a task failed, shown on its row until
  /// the next try.
  final breakdownErrors = <String, Object>{};

  void dismissBreakdownError(String date, String id) {
    if (breakdownErrors.remove('$date/$id') != null) _notify();
  }

  bool breakingDown(String date, String id) =>
      _breakdowns.contains('$date/$id');

  /// Steps already written while a suggestion streams in, shown on its row
  /// until the answer is complete.
  final breakdownDrafts = <String, List<String>>{};

  /// Suggests steps for a task outside any row, so scrolling the row away or
  /// switching tabs keeps the result. The steps are added at once with Undo,
  /// and only to the task exactly as it was when asked.
  Future<void> suggestSteps(
    String date,
    String id,
    Future<List<String>> Function(
      Task original,
      void Function(List<String> steps) onSteps,
    )
    request,
  ) async {
    final key = '$date/$id';
    final task = findTask(date, id);
    if (task == null || task.closed || !_breakdowns.add(key)) return;
    breakdownErrors.remove(key);
    final original = task.clone();
    final fingerprint = jsonEncode(original.toJson());
    _notify();
    try {
      final steps = await request(original, (partial) {
        if (_disposed || !_breakdowns.contains(key)) return;
        breakdownDrafts[key] = List.unmodifiable(partial);
        _notify();
      });
      if (_disposed) return;
      final current = findTask(date, id);
      // A task deleted meanwhile simply gets no steps.
      if (current == null) return;
      final known = {...current.subtasks.map((step) => step.id)};
      final before = current.clone();
      addBreakdown(date, id, fingerprint, steps);
      final after = findTask(date, id);
      if (after == null) return;
      final added = {
        for (final step in after.subtasks)
          if (!known.contains(step.id)) step.id,
      };
      if (added.isEmpty) return;
      _undo = () {
        final latest = findTask(date, id);
        if (latest == null) return;
        latest.subtasks.removeWhere((step) => added.contains(step.id));
        latest.status = before.status;
        latest.finish = before.finish;
      };
      undoLabel = ui("Suggested steps added");
      changed();
    } catch (error) {
      if (_disposed) return;
      breakdownErrors[key] = error;
    } finally {
      _breakdowns.remove(key);
      breakdownDrafts.remove(key);
      _notify();
    }
  }

  void addBreakdown(
    String date,
    String id,
    String fingerprint,
    List<String> steps,
  ) {
    final task = findTask(date, id);
    if (task == null ||
        task.closed ||
        jsonEncode(task.toJson()) != fingerprint) {
      throw StateError(
        ui(
          "The task changed while the suggestion was being generated. Please try again.",
        ),
      );
    }
    for (final text in steps) {
      if (!task.subtasks.any((s) => s.text.trim() == text.trim())) {
        task.subtasks.add(Task(text: text.trim(), goalId: goalIdForTask(task)));
      }
    }
    if (task.status == TaskStatus.done) task.status = TaskStatus.partial;
    task.finish?.reviewReady = false;
    changed();
  }

  void applyPlan(DayPlan plan) {
    if (plan.date != selectedDate ||
        plan.fingerprint != tasksFingerprint(planningTasks)) {
      throw StateError(
        ui("Tasks changed while this plan was open. Generate a fresh plan."),
      );
    }
    final prefix = 'plan_${plan.date}_';
    final removed = <String, List<({int index, Task task})>>{};
    final created = <String, String>{};
    for (final dated in planningTasks) {
      final parent = dated.task;
      final old = <({int index, Task task})>[
        for (var i = 0; i < parent.subtasks.length; i++)
          if (replaceablePlanStep(parent.subtasks[i], plan.date))
            (index: i, task: parent.subtasks[i].clone()),
      ];
      if (old.isNotEmpty) removed['${dated.date}/${parent.id}'] = old;
      parent.subtasks.removeWhere((t) => replaceablePlanStep(t, plan.date));
      for (final block in plan.blocks.where(
        (b) => b.taskId == parent.id && b.sourceDate == dated.date,
      )) {
        final text =
            '${block.time}–${block.endTime} ${block.action}${block.assignedTo == 'human' ? '' : ' [${block.assignedTo}]'}';
        if (parent.subtasks.any((step) => step.text == text)) continue;
        final step = Task(
          id: '$prefix${newId()}_h${planTextHash(text)}',
          text: text,
          goalId: goalIdForTask(parent),
        );
        parent.subtasks.add(step);
        created[step.id] = jsonEncode(step.toJson());
      }
      if (parent.subtasks.isNotEmpty) {
        parent.finish?.reviewReady = false;
        if (parent.status == TaskStatus.done) {
          parent.status = TaskStatus.partial;
        }
      }
    }
    _undo = () {
      for (final entry in days.entries) {
        for (final root in entry.value) {
          for (final parent in root.flattened.toList()) {
            parent.subtasks.removeWhere(
              (t) => created[t.id] == jsonEncode(t.toJson()),
            );
            if (!parent.closed) {
              for (final old
                  in removed['${entry.key}/${parent.id}'] ??
                      <({int index, Task task})>[]) {
                if (!parent.subtasks.any((t) => t.id == old.task.id)) {
                  parent.subtasks.insert(
                    min(old.index, parent.subtasks.length),
                    old.task.clone(),
                  );
                }
              }
            }
          }
        }
      }
    };
    undoLabel = ui("Plan applied");
    changed();
  }

  void startFocus(Task task, int minutes) {
    if (focus.activeSession != null) {
      throw StateError(ui("Finish the current focus session first"));
    }
    final now = DateTime.now().millisecondsSinceEpoch;
    focus.sessionDurationMinutes = minutes.clamp(1, 240);
    focus.activeSession = FocusSession(
      taskId: task.id,
      taskText: focusTaskLabel(task.text),
      goalId: goalIdForTask(task),
      durationMinutes: focus.sessionDurationMinutes,
      startedAt: now,
      endsAt: now + focus.sessionDurationMinutes * 60000,
    );
    changed();
  }

  void pauseFocus() {
    final s = focus.activeSession;
    if (s != null && s.pausedAt == null) {
      s.pausedAt = DateTime.now().millisecondsSinceEpoch;
      changed();
    }
  }

  void resumeFocus() {
    final s = focus.activeSession;
    if (s != null && s.pausedAt != null) {
      s.endsAt += DateTime.now().millisecondsSinceEpoch - s.pausedAt!;
      s.pausedAt = null;
      changed();
    }
  }

  void finishFocus() {
    final s = focus.activeSession;
    if (s == null) return;
    final now = DateTime.now();
    final maxHistory = focus.missionHistory.fold<int>(
      0,
      (n, m) => max(n, m.orbitIndex),
    );
    final index = max(focus.lastOrbitIndex, maxHistory) + 1;
    const stops = ['Moon', 'Venus', 'Mars', 'Saturn', 'Earth'];
    focus.missionHistory.insert(
      0,
      MissionRecord(
        id: newId(),
        taskId: s.taskId,
        taskText: s.taskText,
        goalId: s.goalId,
        focusedMs: s.focusedMsAt(now),
        durationMinutes: s.durationMinutes,
        completedAt: now.millisecondsSinceEpoch,
        orbitIndex: index,
        vehicleCode: 'ST-${index.toString().padLeft(3, '0')}',
        orbitLabel: stops[(index - 1) % stops.length],
      ),
    );
    focus.lastOrbitIndex = index;
    focus.missionHistory = focus.missionHistory
        .take(focus.archiveRetentionLimit)
        .toList();
    focus.activeSession = null;
    changed();
  }

  void cancelFocus() {
    final session = focus.activeSession;
    focus.activeSession = null;
    if (session != null) {
      _undo = () => focus.activeSession ??= session;
      undoLabel = ui("Session discarded");
    }
    changed();
  }

  void setRetention(int value) {
    if (![6, 12, 24].contains(value)) return;
    focus.archiveRetentionLimit = value;
    focus.missionHistory = focus.missionHistory.take(value).toList();
    changed();
  }

  Map<String, dynamic>? syncRecord(String key, {bool focusDetails = false}) {
    if (key.startsWith('day:')) {
      final date = key.substring(4), tasks = days[key.substring(4)];
      return tasks == null
          ? null
          : {
              'date': date,
              'tasks': tasks.map((task) => task.toJson()).toList(),
            };
    }
    if (key == 'goals') return goals.toJson();
    if (key.startsWith('focus:')) {
      final mission = focus.missionHistory
          .where((mission) => mission.id == key.substring(6))
          .firstOrNull;
      return focusDetails ? mission?.toJson() : mission?.toSyncJson();
    }
    return null;
  }

  Map<String, Map<String, dynamic>> syncRecords({bool focusDetails = false}) =>
      {
        for (final e in days.entries)
          'day:${e.key}': {
            'date': e.key,
            'tasks': e.value.map((t) => t.toJson()).toList(),
          },
        'goals': goals.toJson(),
        for (final mission in focus.missionHistory)
          'focus:${mission.id}': focusDetails
              ? mission.toJson()
              : mission.toSyncJson(),
      };
  Future<void> applySyncRecord(
    String key,
    Map<String, dynamic>? payload, {
    bool deleted = false,
  }) async {
    if (key.startsWith('day:')) {
      final d = key.substring(4);
      parseDate(d);
      if (deleted) {
        days.remove(d);
      } else {
        if (payload?['date'] != d || payload?['tasks'] is! List) {
          throw FormatException(ui("Invalid synced day"));
        }
        days[d] = _parseTasks(payload!['tasks'] as List);
      }
    } else if (key == 'goals') {
      goals = deleted ? Goals() : Goals.fromJson(payload!);
    } else if (key.startsWith('focus:')) {
      final id = key.substring(6);
      final mission = deleted ? null : MissionRecord.fromJson(payload!);
      if (mission != null && mission.id != id) {
        throw FormatException(ui("Invalid mission ID"));
      }
      final local = focus.missionHistory.where((m) => m.id == id).firstOrNull;
      focus.missionHistory.removeWhere((m) => m.id == id);
      if (mission != null) {
        // A legacy echo cannot remove measurements. Richer downloads may
        // supply one or both fields, including an explicitly reviewed choice.
        focus.missionHistory.add(
          local != null && mapEquals(local.toSyncJson(), mission.toSyncJson())
              ? MissionRecord.fromJson({...local.toJson(), ...mission.toJson()})
              : mission,
        );
      }
      focus.missionHistory.sort(
        (a, b) => b.completedAt.compareTo(a.completedAt),
      );
      focus.lastOrbitIndex = focus.missionHistory.fold(
        focus.lastOrbitIndex,
        (n, m) => max(n, m.orbitIndex),
      );
      focus.missionHistory = focus.missionHistory
          .take(focus.archiveRetentionLimit)
          .toList();
    } else {
      throw FormatException(ui("Unknown sync record"));
    }
    _undo = null;
    undoLabel = null;
    changed();
    await flush();
  }
}
