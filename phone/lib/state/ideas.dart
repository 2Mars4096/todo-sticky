part of 'sticky_store.dart';

/// Local notebook data. Only a promoted task enters the sync payload.
class NotebookIdea {
  final String id;
  final String text;
  final String? goalId;
  const NotebookIdea(this.id, this.text, this.goalId);

  Map<String, dynamic> toJson() => {
    'id': id,
    'text': text,
    if (goalId != null) 'goalId': goalId,
  };
}

extension IdeaStore on StickyStore {
  List<NotebookIdea> get ideas => List.unmodifiable(_ideas);
  bool get hasIdeas => _ideas.isNotEmpty;
  bool get ideasReadable => _unreadableIdeas == null;

  void _readIdeas(Object? raw) {
    _ideas = [];
    _unreadableIdeas = null;
    if (raw == null) return;
    try {
      final ids = <String>{};
      for (final item in raw as List) {
        final row = object(item);
        final id = goalLinkId(row['id']);
        final text = textValue(row['text'], max: maxTaskTextLength);
        if (id == null || !ids.add(id) || text.trim().isEmpty) {
          throw const FormatException();
        }
        _ideas.add(NotebookIdea(id, text, goalLinkId(row['goalId'])));
      }
    } catch (_) {
      // A damaged local idea must never block the notebook or be overwritten.
      _unreadableIdeas = raw;
      _ideas.clear();
    }
  }

  String? openIdeaProject(String? id) {
    if (id == null || findGoal(id)?.done != false) return null;
    return goalLinkId(id);
  }

  void saveIdea(String text, String? goalId) {
    if (!ready || !ideasReadable) throw StateError(ui('Could not save ideas'));
    final value = text.trim();
    if (value.isEmpty) throw ArgumentError(ui('Write an idea first'));
    _checkTaskText(value);
    _ideas.insert(0, NotebookIdea(newId(), value, openIdeaProject(goalId)));
    changed();
  }

  void assignIdea(NotebookIdea idea, String? goalId) {
    final index = _ideas.indexOf(idea);
    if (index < 0) return;
    final next = NotebookIdea(idea.id, idea.text, openIdeaProject(goalId));
    if (next.goalId == idea.goalId) return;
    _ideas[index] = next;
    _undo = () {
      final at = _ideas.indexOf(next);
      if (at >= 0) _ideas[at] = idea;
    };
    undoLabel = ui('Project');
    changed();
  }

  void discardIdea(NotebookIdea idea) => _removeIdea(idea);

  bool promoteIdea(NotebookIdea idea, String date) {
    parseDate(date);
    // A restored backup may meet an already-synced promotion on another date.
    if (!_ideas.contains(idea) || taskById(idea.id) != null) return false;
    _removeIdea(idea, date: date);
    return true;
  }

  void _removeIdea(NotebookIdea idea, {String? date}) {
    final index = _ideas.indexOf(idea);
    if (index < 0) return;
    // Save the task and remove the idea in one snapshot. A second tap is inert.
    final task = date == null
        ? null
        : Task(
            id: idea.id,
            text: idea.text,
            goalId: openIdeaProject(idea.goalId),
          );
    _ideas.removeAt(index);
    if (date != null && task != null) (days[date] ??= []).add(task);
    final original = jsonEncode(task?.toJson());
    _undo = () {
      if (task != null && date != null) {
        if (jsonEncode(task.toJson()) != original ||
            !tasksFor(date).remove(task)) {
          return;
        }
      }
      _ideas.insert(min(index, _ideas.length), idea);
    };
    undoLabel = task == null ? ui('Idea discarded') : ui('Added to Dockit');
    changed();
  }
}
