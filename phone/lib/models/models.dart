import '../interface_locale.dart';

import 'dart:convert';
import 'dart:math';

String newId() {
  final r = Random.secure();
  final bytes = List<int>.generate(16, (_) => r.nextInt(256));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  final h = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}';
}

String dateKey(DateTime date) =>
    '${date.year.toString().padLeft(4, '0')}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
DateTime parseDate(String value) {
  if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(value)) {
    throw FormatException(ui("Invalid date"));
  }
  final d = DateTime.parse(value);
  if (dateKey(d) != value) throw FormatException(ui("Invalid date"));
  return d;
}

Map<String, dynamic> object(Object? value) {
  if (value is! Map) throw FormatException(ui("Expected an object"));
  return Map<String, dynamic>.from(value);
}

/// Shared sync limits: content beyond them cannot leave this device.
const maxTaskTextLength = 5000;
const maxStepDepth = 12;

/// Focus history labels are single-line in the sync contract.
String focusTaskLabel(String text) {
  final line = text.replaceAll(RegExp(r'\s+'), ' ').trim();
  if (line.isEmpty) return '(Blank task)';
  return line.length <= maxTaskTextLength
      ? line
      : line.substring(0, maxTaskTextLength);
}

String textValue(Object? value, {int max = 20000}) {
  if (value is! String || value.length > max) {
    throw FormatException(ui("Invalid text"));
  }
  return value;
}

int integerValue(Object? value) {
  if (value is! num || !value.isFinite || value != value.roundToDouble()) {
    throw FormatException(ui("Invalid whole number"));
  }
  return value.toInt();
}

enum TaskStatus { todo, done, partial, question, stopped }

/// Copies JSON values so a kept unknown field is never shared between tasks.
dynamic _jsonCopy(dynamic value) => jsonDecode(jsonEncode(value));

/// Keys of [json] outside [known], kept verbatim so a field written by another
/// client survives an edit and sync here.
Map<String, dynamic> _unknown(Map<String, dynamic> json, Set<String> known) => {
  for (final entry in json.entries)
    if (!known.contains(entry.key)) entry.key: _jsonCopy(entry.value),
};

/// Limits of the shared brief contract (plugin `validBrief`, host
/// `brief_problem`): texts up to 5000, up to 200 inputs and dependencies, ids
/// up to 128 characters.
const briefTextLimit = 5000, briefListLimit = 200, briefIdLimit = 128;

/// Whether [value] has the shared brief shape. Keys a client does not know
/// are allowed and kept.
bool validBrief(Object? value) {
  if (value is! Map) return false;
  bool text(Object? item, int limit) => item is String && item.length <= limit;
  bool id(Object? item) => text(item, briefIdLimit) && (item as String) != '';
  if ([
    'outcome',
    'deliverable',
  ].any((key) => value.containsKey(key) && !text(value[key], briefTextLimit))) {
    return false;
  }
  final inputs = value['inputs'] ?? const [],
      depends = value['dependsOn'] ?? const [];
  return inputs is List &&
      inputs.length <= briefListLimit &&
      inputs.every(
        (item) =>
            item is Map &&
            id(item['id']) &&
            text(item['text'], briefTextLimit) &&
            item['done'] is bool,
      ) &&
      depends is List &&
      depends.length <= briefListLimit &&
      depends.every(id);
}

/// Something the task needs before it can start.
class BriefInput {
  final String id;
  String text;
  bool done;
  final Map<String, dynamic> extra;
  BriefInput({
    String? id,
    required this.text,
    this.done = false,
    Map<String, dynamic>? extra,
  }) : id = id ?? newId(),
       extra = extra ?? {};
  static const _known = {'id', 'text', 'done'};
  factory BriefInput.fromJson(Map<String, dynamic> json) {
    final id = json['id'], text = json['text'];
    if (id is! String || id.isEmpty || text is! String) {
      throw FormatException(ui("Invalid text"));
    }
    return BriefInput(
      id: id,
      text: text,
      done: json['done'] == true,
      extra: _unknown(json, _known),
    );
  }
  Map<String, dynamic> toJson() => {
    ...extra,
    'id': id,
    'text': text,
    'done': done,
  };
}

/// What a task hands over: the result it delivers, what it needs and what it
/// waits on. "Done when" stays in [FinishPromise.doneWhen]. Every field is
/// optional and empty fields are not stored.
class TaskBrief {
  String? outcome;
  String? deliverable;
  List<BriefInput> inputs;
  List<String> dependsOn;
  final Map<String, dynamic> extra;
  TaskBrief({
    this.outcome,
    this.deliverable,
    List<BriefInput>? inputs,
    List<String>? dependsOn,
    Map<String, dynamic>? extra,
  }) : inputs = inputs ?? [],
       dependsOn = dependsOn ?? [],
       extra = extra ?? {};
  static const _known = {'outcome', 'deliverable', 'inputs', 'dependsOn'};

  /// Throws on a brief this client cannot read, which [FinishPromise] then
  /// keeps untouched.
  factory TaskBrief.fromJson(Map<String, dynamic> json) {
    if (!validBrief(json)) throw FormatException(ui("Invalid text"));
    String? text(Object? value) =>
        value is String && value.trim().isNotEmpty ? value : null;
    final inputs = json['inputs'] as List? ?? const [];
    final depends = json['dependsOn'] as List? ?? const [];
    return TaskBrief(
      outcome: text(json['outcome']),
      deliverable: text(json['deliverable']),
      inputs: inputs.map((v) => BriefInput.fromJson(object(v))).toList(),
      dependsOn: depends.cast<String>().toList(),
      extra: _unknown(json, _known),
    );
  }

  bool get isEmpty =>
      (outcome?.trim().isEmpty ?? true) &&
      (deliverable?.trim().isEmpty ?? true) &&
      inputs.isEmpty &&
      dependsOn.isEmpty &&
      extra.isEmpty;

  Map<String, dynamic> toJson() => {
    ...extra,
    if (outcome?.trim().isNotEmpty == true) 'outcome': outcome,
    if (deliverable?.trim().isNotEmpty == true) 'deliverable': deliverable,
    if (inputs.isNotEmpty) 'inputs': inputs.map((i) => i.toJson()).toList(),
    if (dependsOn.isNotEmpty) 'dependsOn': [...dependsOn],
  };

  TaskBrief copy() => TaskBrief.fromJson(toJson());
}

/// Brief fields the task editor changed; null keeps the stored value, so a
/// draft that arrived while editing is not overwritten by an untouched field.
class BriefEdit {
  final String? outcome, deliverable;
  final List<BriefInput>? inputs;
  final List<String>? dependsOn;
  const BriefEdit({
    this.outcome,
    this.deliverable,
    this.inputs,
    this.dependsOn,
  });
  bool get isEmpty =>
      outcome == null &&
      deliverable == null &&
      inputs == null &&
      dependsOn == null;
}

/// A drafted brief. Only fields still empty on the task are filled.
class BriefDraft {
  final String? outcome, deliverable, doneWhen;
  final List<String> inputs;
  const BriefDraft({
    this.outcome,
    this.deliverable,
    this.doneWhen,
    this.inputs = const [],
  });
}

class FinishPromise {
  String? doneWhen;
  String? by;
  String? originalBy;
  bool? reviewReady;
  List<Map<String, dynamic>> deadlineChanges;
  TaskBrief? brief;

  /// Finish fields this client does not know, including a brief it cannot
  /// read. They are written back unchanged.
  final Map<String, dynamic> extra;
  FinishPromise({
    this.doneWhen,
    this.by,
    this.originalBy,
    this.reviewReady,
    List<Map<String, dynamic>>? deadlineChanges,
    this.brief,
    Map<String, dynamic>? extra,
  }) : deadlineChanges = deadlineChanges ?? [],
       extra = extra ?? {};
  static const _known = {
    'doneWhen',
    'by',
    'originalBy',
    'reviewReady',
    'deadlineChanges',
    'brief',
  };
  factory FinishPromise.fromJson(Map<String, dynamic> json) {
    final by = json['by'] == '' ? null : json['by'] as String?;
    final original = json['originalBy'] == ''
        ? null
        : json['originalBy'] as String?;
    if (by != null) parseDate(by);
    if (original != null) parseDate(original);
    final extra = _unknown(json, _known);
    TaskBrief? brief;
    final raw = json['brief'];
    if (raw is Map) {
      try {
        brief = TaskBrief.fromJson(Map<String, dynamic>.from(raw));
      } on Object {
        extra['brief'] = _jsonCopy(raw);
      }
    } else if (raw != null) {
      extra['brief'] = _jsonCopy(raw);
    }
    return FinishPromise(
      doneWhen: json['doneWhen'] as String?,
      by: by,
      originalBy: original,
      reviewReady: json.containsKey('reviewReady')
          ? json['reviewReady'] == true
          : null,
      deadlineChanges: (json['deadlineChanges'] as List? ?? [])
          .map(object)
          .toList(),
      brief: brief == null || brief.isEmpty ? null : brief,
      extra: extra,
    );
  }
  Map<String, dynamic> toJson() => {
    ...extra,
    if (doneWhen != null) 'doneWhen': doneWhen,
    if (by != null) 'by': by,
    if (originalBy != null) 'originalBy': originalBy,
    if (reviewReady != null) 'reviewReady': reviewReady,
    if (deadlineChanges.isNotEmpty) 'deadlineChanges': deadlineChanges,
    if (brief != null && !brief!.isEmpty) 'brief': brief!.toJson(),
  };
}

/// The first thing a task still needs before it can be handed over, in the
/// order every client checks it.
enum BriefGap { destination, deliverable, doneWhen, inputs, dependency }

/// Computes readiness; nothing stores it. [lookup] resolves a task id; an id
/// it cannot resolve counts as finished.
({BriefGap gap, Object? detail})? briefGap(
  Task task, {
  required bool destination,
  required Task? Function(String id) lookup,
}) {
  if (!destination) return (gap: BriefGap.destination, detail: null);
  final finish = task.finish, brief = finish?.brief;
  if (brief?.deliverable?.trim().isNotEmpty != true) {
    return (gap: BriefGap.deliverable, detail: null);
  }
  if (finish?.doneWhen?.trim().isNotEmpty != true) {
    return (gap: BriefGap.doneWhen, detail: null);
  }
  final open = brief!.inputs.where((input) => !input.done).length;
  if (open > 0) return (gap: BriefGap.inputs, detail: open);
  for (final id in brief.dependsOn) {
    final other = lookup(id);
    if (other != null && other.status != TaskStatus.done) {
      return (gap: BriefGap.dependency, detail: briefTaskLabel(other.text));
    }
  }
  return null;
}

/// A task's first line, for chips and the "Waiting on" line.
String briefTaskLabel(String text) {
  final line = text
      .split('\n')
      .map((l) => l.trim())
      .firstWhere((l) => l.isNotEmpty, orElse: () => '');
  return line.isEmpty ? ui("(Blank task)") : line;
}

class Task {
  final String id;
  String text;
  TaskStatus status;
  List<Task> subtasks;
  FinishPromise? finish;
  String? goalId;
  String? goalStepId;
  Task({
    String? id,
    required this.text,
    this.status = TaskStatus.todo,
    List<Task>? subtasks,
    this.finish,
    this.goalId,
    this.goalStepId,
  }) : id = id ?? newId(),
       subtasks = subtasks ?? [];
  bool get closed => status == TaskStatus.done || status == TaskStatus.stopped;
  factory Task.fromJson(Map<String, dynamic> json, [int depth = 0]) {
    if (depth > 32) throw FormatException(ui("Task nesting is too deep"));
    final id = textValue(json['id'], max: 300);
    if (id.isEmpty) throw FormatException(ui("Task ID is required"));
    final status = TaskStatus.values
        .where((s) => s.name == json['status'])
        .firstOrNull;
    if (status == null) throw FormatException(ui("Unknown task status"));
    final children = json['subtasks'];
    if (children is! List || children.length > 10000) {
      throw FormatException(ui("Invalid task steps"));
    }
    final goalId = goalLinkId(json['goalId']);
    final goalStepId = goalLinkId(json['goalStepId']);
    if (goalStepId != null && goalId == null) {
      throw FormatException(ui("A goal step needs its goal"));
    }
    return Task(
      id: id,
      text: textValue(json['text']),
      status: status,
      subtasks: children
          .map((v) => Task.fromJson(object(v), depth + 1))
          .toList(),
      finish: json['finish'] == null
          ? null
          : FinishPromise.fromJson(object(json['finish'])),
      goalId: goalId,
      goalStepId: goalStepId,
    );
  }
  Map<String, dynamic> toJson() => {
    'id': id,
    'text': text,
    'status': status.name,
    'subtasks': subtasks.map((t) => t.toJson()).toList(),
    if (finish != null) 'finish': finish!.toJson(),
    if (goalId != null) 'goalId': goalId,
    if (goalStepId != null) 'goalStepId': goalStepId,
  };
  Task clone() => Task.fromJson(object(jsonDecode(jsonEncode(toJson()))));
  void completeTree() {
    status = TaskStatus.done;
    for (final child in subtasks) {
      child.completeTree();
    }
  }

  Task? find(String target) {
    if (id == target) return this;
    for (final child in subtasks) {
      final found = child.find(target);
      if (found != null) return found;
    }
    return null;
  }

  Iterable<Task> get flattened sync* {
    yield this;
    for (final child in subtasks) {
      yield* child.flattened;
    }
  }
}

String? goalLinkId(Object? value) {
  if (value == null) return null;
  if (value is! String || !RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(value)) {
    throw FormatException(ui("Invalid goal link"));
  }
  return value;
}

class GoalPlanStep {
  final String id;
  String text;
  GoalPlanStep({String? id, required this.text}) : id = id ?? newId();
  factory GoalPlanStep.fromJson(Map<String, dynamic> json) {
    final id = goalLinkId(json['id']);
    final text = textValue(json['text'], max: 5000);
    if (id == null || text.trim().isEmpty) {
      throw FormatException(ui("Invalid goal step"));
    }
    return GoalPlanStep(id: id, text: text);
  }
  Map<String, dynamic> toJson() => {'id': id, 'text': text};
}

class GoalItem {
  final String id;
  String text;
  bool done;
  List<GoalPlanStep> plan;
  GoalItem({
    String? id,
    required this.text,
    this.done = false,
    List<GoalPlanStep>? plan,
  }) : id = id ?? newId(),
       plan = plan ?? [];
  factory GoalItem.fromJson(Map<String, dynamic> j) {
    final raw = j['plan'] ?? [];
    if (raw is! List || raw.length > 200) {
      throw FormatException(ui("Invalid goal plan"));
    }
    final plan = raw.map((v) => GoalPlanStep.fromJson(object(v))).toList();
    if (plan.map((step) => step.id).toSet().length != plan.length) {
      throw FormatException(ui("Duplicate goal step IDs"));
    }
    return GoalItem(
      id: textValue(j['id'], max: 300),
      text: textValue(j['text']),
      done: j['done'] == true,
      plan: plan,
    );
  }
  Map<String, dynamic> toJson() => {
    'id': id,
    'text': text,
    'done': done,
    if (plan.isNotEmpty) 'plan': plan.map((step) => step.toJson()).toList(),
  };
}

class Goals {
  List<GoalItem> targets;
  List<GoalItem> recurring;
  Goals({List<GoalItem>? targets, List<GoalItem>? recurring})
    : targets = targets ?? [],
      recurring = recurring ?? [];
  factory Goals.fromJson(Map<String, dynamic> j) => Goals(
    targets: (j['targets'] as List? ?? [])
        .map((v) => GoalItem.fromJson(object(v)))
        .toList(),
    recurring: (j['recurring'] as List? ?? [])
        .map((v) => GoalItem.fromJson(object(v)))
        .toList(),
  );
  Map<String, dynamic> toJson() => {
    'targets': targets.map((t) => t.toJson()).toList(),
    'recurring': recurring.map((t) => t.toJson()).toList(),
  };
}

class FocusSession {
  final String taskId;
  final String taskText;
  final String? goalId;
  final int durationMinutes;
  final int startedAt;
  int endsAt;
  int? pausedAt;
  FocusSession({
    required this.taskId,
    required this.taskText,
    this.goalId,
    required this.durationMinutes,
    required this.startedAt,
    required this.endsAt,
    this.pausedAt,
  });
  factory FocusSession.fromJson(Map<String, dynamic> j) => FocusSession(
    taskId: textValue(j['taskId']),
    taskText: textValue(j['taskText']),
    goalId: j['goalId'] as String?,
    durationMinutes: integerValue(j['durationMinutes']),
    startedAt: j['startedAt'] as int,
    endsAt: j['endsAt'] as int,
    pausedAt: j['pausedAt'] as int?,
  );
  Map<String, dynamic> toJson() => {
    'taskId': taskId,
    'taskText': taskText,
    if (goalId != null) 'goalId': goalId,
    'durationMinutes': durationMinutes,
    'startedAt': startedAt,
    'endsAt': endsAt,
    'pausedAt': pausedAt,
  };
  int remaining([DateTime? now]) => max(
    0,
    endsAt - (pausedAt ?? (now ?? DateTime.now()).millisecondsSinceEpoch),
  );

  // Resuming shifts endsAt by the break. A current pause freezes remaining.
  int focusedMsAt(DateTime now) =>
      max(0, durationMinutes * 60000 - remaining(now));
}

class MissionRecord {
  final String id;
  final String taskId;
  final String taskText;
  final String? goalId;
  final int? focusedMs;
  final int durationMinutes;
  final int completedAt;
  final int orbitIndex;
  final String vehicleCode;
  final String orbitLabel;
  MissionRecord({
    required this.id,
    required this.taskId,
    required this.taskText,
    this.goalId,
    this.focusedMs,
    required this.durationMinutes,
    required this.completedAt,
    required this.orbitIndex,
    required this.vehicleCode,
    required this.orbitLabel,
  });
  factory MissionRecord.fromJson(Map<String, dynamic> j) => MissionRecord(
    id: textValue(j['id']),
    taskId: textValue(j['taskId']),
    taskText: focusTaskLabel(textValue(j['taskText'])),
    goalId: j['goalId'] as String?,
    focusedMs: j['focusedMs'] as int?,
    durationMinutes: integerValue(j['durationMinutes']),
    completedAt: integerValue(j['completedAt']),
    orbitIndex: integerValue(j['orbitIndex']),
    vehicleCode: textValue(j['vehicleCode']),
    orbitLabel: textValue(j['orbitLabel']),
  );
  Map<String, dynamic> toJson() => {
    ...toSyncJson(),
    if (goalId != null) 'goalId': goalId,
    if (focusedMs != null) 'focusedMs': focusedMs,
  };

  // Hosts without negotiated focus details accept only these original fields.
  Map<String, dynamic> toSyncJson() => {
    'id': id,
    'taskId': taskId,
    'taskText': taskText,
    'durationMinutes': durationMinutes,
    'completedAt': completedAt,
    'orbitIndex': orbitIndex,
    'vehicleCode': vehicleCode,
    'orbitLabel': orbitLabel,
  };
}

class FocusState {
  int sessionDurationMinutes;
  int archiveRetentionLimit;
  int lastOrbitIndex;
  FocusSession? activeSession;
  List<MissionRecord> missionHistory;
  FocusState({
    this.sessionDurationMinutes = 25,
    this.archiveRetentionLimit = 12,
    this.lastOrbitIndex = 0,
    this.activeSession,
    List<MissionRecord>? missionHistory,
  }) : missionHistory = missionHistory ?? [];
  factory FocusState.fromJson(Map<String, dynamic> j) => FocusState(
    sessionDurationMinutes: (j['sessionDurationMinutes'] as int? ?? 25).clamp(
      1,
      240,
    ),
    archiveRetentionLimit: [6, 12, 24].contains(j['archiveRetentionLimit'])
        ? j['archiveRetentionLimit'] as int
        : 12,
    lastOrbitIndex: j['lastOrbitIndex'] as int? ?? 0,
    activeSession: j['activeSession'] == null
        ? null
        : FocusSession.fromJson(object(j['activeSession'])),
    missionHistory: (j['missionHistory'] as List? ?? [])
        .map((v) => MissionRecord.fromJson(object(v)))
        .toList(),
  );
  Map<String, dynamic> toJson() => {
    'sessionDurationMinutes': sessionDurationMinutes,
    'archiveRetentionLimit': archiveRetentionLimit,
    'lastOrbitIndex': lastOrbitIndex,
    'activeSession': activeSession?.toJson(),
    'missionHistory': missionHistory.map((m) => m.toJson()).toList(),
  };
}

const providerPresets = <String, Map<String, String>>{
  'diane': {
    'name': 'pipedreams account',
    'base': 'https://dear-diane-202610-api.web.app',
    'model': '',
  },
  'moonshot': {
    'name': 'Moonshot · Kimi',
    'base': 'https://api.moonshot.ai/v1',
    'model': 'kimi-k2.6',
  },
  'openrouter': {
    'name': 'OpenRouter',
    'base': 'https://openrouter.ai/api/v1',
    'model': 'openrouter/auto',
  },
  'openai': {
    'name': 'OpenAI',
    'base': 'https://api.openai.com/v1',
    'model': 'gpt-4o-mini',
  },
  'anthropic': {
    'name': 'Anthropic · Claude',
    'base': 'https://api.anthropic.com/v1',
    'model': 'claude-sonnet-4-20250514',
  },
  'gemini': {
    'name': 'Google · Gemini',
    'base': 'https://generativelanguage.googleapis.com/v1beta',
    'model': 'gemini-2.0-flash',
  },
  'custom': {'name': 'Custom OpenAI-compatible', 'base': '', 'model': ''},
};

class ProviderProfile {
  String apiBase;
  String model;
  ProviderProfile({required this.apiBase, required this.model});
  factory ProviderProfile.fromJson(Map<String, dynamic> j) => ProviderProfile(
    apiBase: j['apiBase'] as String? ?? '',
    model: j['model'] as String? ?? '',
  );
  Map<String, dynamic> toJson() => {'apiBase': apiBase, 'model': model};
}

class Preferences {
  String interfaceLanguage;
  String provider;
  bool providerChosen;
  Map<String, ProviderProfile> profiles;
  List<Map<String, dynamic>> machines;
  String material;
  bool showEarlier;
  bool showCompleted;
  String planningStart;
  String planningEnd;
  List<String> planningMachines;
  Preferences({
    this.interfaceLanguage = 'system',
    this.provider = 'moonshot',
    this.providerChosen = false,
    Map<String, ProviderProfile>? profiles,
    List<Map<String, dynamic>>? machines,
    this.material = 'paper',
    this.showEarlier = false,
    this.showCompleted = true,
    this.planningStart = '09:00',
    this.planningEnd = '17:00',
    this.planningMachines = const [],
  }) : profiles = profiles ?? {},
       machines = machines ?? [];
  bool get usesDianeModelAccount =>
      provider == 'diane' ||
      provider == 'openrouter' ||
      Uri.tryParse(profile().apiBase.trim())?.host.toLowerCase() ==
          'openrouter.ai';

  ProviderProfile profile([String? name]) {
    final id = name ?? provider;
    final p = providerPresets[id] ?? providerPresets['custom']!;
    return profiles[id] ??
        ProviderProfile(apiBase: p['base']!, model: p['model']!);
  }

  factory Preferences.fromJson(Map<String, dynamic> j) => Preferences(
    interfaceLanguage: languageNames.containsKey(j['interfaceLanguage'])
        ? j['interfaceLanguage'] as String
        : 'system',
    provider: providerPresets.containsKey(j['provider'])
        ? j['provider'] as String
        : 'moonshot',
    providerChosen: j['providerChosen'] is bool
        ? j['providerChosen'] as bool
        : j.containsKey('provider'),
    profiles: object(j['profiles'] ?? {})
        .map((k, v) => MapEntry(k, ProviderProfile.fromJson(object(v)))),
    machines: (j['machines'] as List? ?? []).map(object).toList(),
    material: ['paper', 'frosted', 'liquid'].contains(j['material'])
        ? j['material'] as String
        : 'paper',
    showEarlier: j['showEarlier'] == true,
    showCompleted: j['showCompleted'] != false,
    planningStart:
        j['planningStart'] is String &&
            minutesOfDay(j['planningStart'] as String) != null
        ? j['planningStart'] as String
        : '09:00',
    planningEnd:
        j['planningEnd'] is String &&
            minutesOfDay(j['planningEnd'] as String) != null
        ? j['planningEnd'] as String
        : '17:00',
    planningMachines:
        (j['planningMachines'] is List ? j['planningMachines'] as List : [])
            .whereType<String>()
            .toList(),
  );
  Map<String, dynamic> toJson() => {
    'provider': provider,
    'interfaceLanguage': interfaceLanguage,
    'providerChosen': providerChosen,
    'profiles': profiles.map((k, v) => MapEntry(k, v.toJson())),
    'machines': machines,
    'material': material,
    'showEarlier': showEarlier,
    'showCompleted': showCompleted,
    'planningStart': planningStart,
    'planningEnd': planningEnd,
    'planningMachines': planningMachines,
  };
}

class DatedTask {
  final String date;
  final Task task;
  DatedTask(this.date, this.task);
}

class PlanBlock {
  final String sourceDate;
  final String taskId;
  final String time;
  final String endTime;
  final String action;
  final String assignedTo;
  PlanBlock({
    required this.sourceDate,
    required this.taskId,
    required this.time,
    required this.endTime,
    required this.action,
    required this.assignedTo,
  });
}

class DayPlan {
  final String summary;
  final List<PlanBlock> blocks;
  final String date;
  final String fingerprint;
  DayPlan({
    required this.summary,
    required this.blocks,
    required this.date,
    required this.fingerprint,
  });
}

int? minutesOfDay(String text) {
  if (!RegExp(r'^([01]\d|2[0-3]):[0-5]\d$').hasMatch(text)) return null;
  final p = text.split(':').map(int.parse).toList();
  return p[0] * 60 + p[1];
}

String tasksFingerprint(List<DatedTask> tasks) => jsonEncode(
  tasks.map((t) => {'date': t.date, 'task': t.task.toJson()}).toList(),
);
