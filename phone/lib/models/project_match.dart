import 'models.dart';

final _space = RegExp(r'\s+');
final _validId = RegExp(r'^[A-Za-z0-9_-]{1,128}$');
final _letter = RegExp(r'\p{L}', unicode: true);
final _phrase = RegExp(r'\p{L} \p{L}', unicode: true);
final _acronym = RegExp(r'^[A-Z]{3,}$');
final _leftBoundary = RegExp(r'[ #(\[（【“「,，]$');
final _rightBoundary = RegExp(r'^[ )\]）】”」,，.!?。！？;；]');
final _marker = RegExp(r'(?:^| )#$');
final _leftCue = RegExp(r'(?:^| )(?:for|project) $');
final _rightCue = RegExp(r'^ project(?: |$|[,.!?])');

String _compact(String value) => value.trim().replaceAll(_space, ' ');
String _title(GoalItem goal) => _compact(goal.text.split('\n').first);

/// Meeting labels must match a whole, unique project title.
String? projectForLabel(String label, Iterable<GoalItem> goals) {
  final name = _compact(label).toLowerCase();
  if (name.isEmpty) return null;
  final match = goals
      .where((goal) => _title(goal).toLowerCase() == name)
      .singleOrNull;
  if (match == null || match.done || !_validId.hasMatch(match.id)) return null;
  return match.id;
}

/// Match web/src/projectPlanning.ts. A prefix wins. Otherwise even a weak
/// second mention makes the destination ambiguous.
String? captureProject(String text, Iterable<GoalItem> goals) {
  final prefix = RegExp(r'^([^:\n：]+)[:：]\s*\S').firstMatch(text);
  if (prefix != null) return projectForLabel(prefix[1]!, goals);
  if (RegExp(r'[\r\n:：]').hasMatch(text)) return null;
  final original = _compact(text);
  final line = original.toLowerCase();
  String? found;
  for (final goal in goals) {
    final title = _title(goal);
    final name = title.toLowerCase();
    if (name.isEmpty || !_letter.hasMatch(name)) continue;
    for (
      var at = line.indexOf(name);
      at >= 0;
      at = line.indexOf(name, at + name.length)
    ) {
      final left = line.substring(0, at);
      final right = line.substring(at + name.length);
      if ((left.isNotEmpty && !_leftBoundary.hasMatch(left)) ||
          (right.isNotEmpty && !_rightBoundary.hasMatch(right))) {
        continue;
      }
      if (found != null || goal.done || !_validId.hasMatch(goal.id)) {
        return null;
      }
      final marked =
          _marker.hasMatch(left) ||
          (left.endsWith('[') && right.startsWith(']')) ||
          (left.endsWith('【') && right.startsWith('】'));
      final cue = _leftCue.hasMatch(left) || _rightCue.hasMatch(right);
      final phrase = name.length >= 5 && _phrase.hasMatch(name);
      final acronym =
          _acronym.hasMatch(title) && original.startsWith(title, at);
      if (!marked && !cue && !phrase && !acronym) return null;
      found = goal.id;
      break;
    }
  }
  return found;
}
