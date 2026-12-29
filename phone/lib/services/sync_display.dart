// Display-only labels: preserve merge inputs, issue labels and choice fingerprints.
import '../interface_locale.dart';
import 'sync_merge.dart';

const _fields = <String, String>{
  'text': 'Text',
  'status': 'Status',
  'done': 'Completed',
  'doneWhen': 'Outcome',
  'by': 'Due date',
  'originalBy': 'Original due date',
  'deadlineChanges': 'Deadline history',
  'goalId': 'Project',
  'goalStepId': 'Project step',
  r'$project': 'Project',
  r'$order': 'Order',
};
const _collections = {'tasks', 'subtasks', 'targets', 'recurring', 'plan'};

/// The shared "Done when…" label without its trailing ellipsis, for use as a
/// field name; "Outcome" now names the brief's own outcome.
String doneWhenLabel(String label) =>
    label.replaceFirst(RegExp(r'\s*(…|\.\.\.)$'), '');

String syncFieldLabel(String field) =>
    <String, String>{
      'text': ui('Text'),
      'status': ui('Status'),
      'done': ui('Completion'),
      'doneWhen': doneWhenLabel(ui('Done when…')),
      'by': ui('Due date'),
      'originalBy': ui('Original due date'),
      'deadlineChanges': ui('Deadline history'),
      'goalId': ui('Project'),
      'goalStepId': ui('Project step'),
      r'$project': ui('Project'),
      r'$order': ui('Order'),
    }[field] ??
    field;
String syncStageLabel(String stage) => ui(stage);
String syncDetailLabel(String? detail) => detail == 'Goals and routines'
    ? ui('Goals and routines')
    : detail == 'Focus session'
    ? ui('Focus session')
    : detail ?? '';
String taskStatusDisplayLabel(String status) =>
    <String, String>{
      'todo': ui('To do'),
      'done': ui('Task completed'),
      'partial': ui('In progress'),
      'question': ui('Needs a decision'),
      'stopped': ui('Stopped'),
    }[status] ??
    status;
String mergeIssueDisplayLabel(MergeIssue issue, String recordKey) {
  final parts = issue.path
      .split('/')
      .skip(1)
      .map((p) => p.replaceAll('~1', '/').replaceAll('~0', '~'))
      .toList();
  final last = parts.isEmpty ? '' : parts.last,
      previous = parts.length < 2 ? '' : parts[parts.length - 2];
  final recordId =
      _collections.contains(previous) &&
      !(last == r'$order' && issue.local is List);
  final field = recordId ? null : _fields[last];
  final suffix = field == null ? '' : ' · $field';
  var base = suffix.isNotEmpty && issue.label.endsWith(suffix)
      ? issue.label.substring(0, issue.label.length - suffix.length)
      : issue.label;
  var authored = false;
  for (var i = 0; i < parts.length - 1; i++) {
    if (_collections.contains(parts[i]) &&
        !(parts[i + 1] == r'$order' &&
            i + 2 == parts.length &&
            issue.local is List)) {
      authored = true;
    }
  }
  if (!authored) {
    if (recordKey == 'goals' && base == 'Goals and routines') {
      base = ui('Goals and routines');
    }
    if (recordKey.startsWith('focus:') && base == 'Focus session') {
      base = ui('Focus session');
    }
  }
  return suffix.isNotEmpty && issue.label.endsWith(suffix)
      ? '$base · ${syncFieldLabel(last)}'
      : base;
}

String displayMergeValue(Object? value, [String field = '']) {
  if (value == null) return ui('Deleted');
  if (value is bool) return value ? ui('Yes') : ui('No');
  if (value is String) {
    return field == 'status' ? taskStatusDisplayLabel(value) : value;
  }
  if (value is num) return '$value';
  if (value is List) {
    return value.isEmpty
        ? ui('Empty')
        : value.map((v) => displayMergeValue(v, field)).join('\n');
  }
  final item = (value as Map).cast<String, dynamic>();
  if (item['taskText'] is String && item['durationMinutes'] is num) {
    final elapsed = item['focusedMs'];
    return [
      ui('{0} · {1} min planned\n{2}', [
        item['vehicleCode'],
        item['durationMinutes'],
        item['taskText'],
      ]),
      if (item['goalId'] != null) ui('Project: {0}', [item['goalId']]),
      if (elapsed is int)
        '${ui("Focus")} · ${Duration(milliseconds: elapsed).toString().replaceFirst(RegExp(r"000$"), "")}',
    ].join('\n');
  }
  if (item['goalId'] != null) {
    return ui('Project: {0}', [item['goalId']]) +
        (item['goalStepId'] != null
            ? '\n${ui('Project step: {0}', [item['goalStepId']])}'
            : '');
  }
  if (item['text'] is String) {
    return <String>[
      item['text'],
      if (item['subtasks'] is List)
        ...(item['subtasks'] as List).map((v) => displayMergeValue(v)),
    ].join('\n');
  }
  return item.entries
      .where((e) => !['id', 'goalId', 'goalStepId'].contains(e.key))
      .map(
        (e) => _fields.containsKey(e.key)
            ? '${syncFieldLabel(e.key)}: ${displayMergeValue(e.value, e.key)}'
            : displayMergeValue(e.value, e.key),
      )
      .join('\n');
}

String focusDestinationLabel(String name) =>
    <String, String>{
      'Earth': ui('Earth'),
      'Moon': ui('Moon'),
      'Venus': ui('Venus'),
      'Mars': ui('Mars'),
      'Saturn': ui('Saturn'),
    }[name] ??
    name;
