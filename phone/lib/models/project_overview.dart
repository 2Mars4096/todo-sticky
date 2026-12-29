import 'goal_progress.dart';
import 'models.dart';

/// Only sessions have timestamps. A task's day is its notebook date.
class ProjectActivity {
  final String day;
  final String text;
  final bool done;
  final String? result;
  final MissionRecord? session;
  ProjectActivity.task(DatedTask row, this.result)
    : day = row.date,
      text = row.task.text,
      done = row.task.status == TaskStatus.done,
      session = null;
  ProjectActivity.focus(MissionRecord record)
    : day = dateKey(DateTime.fromMillisecondsSinceEpoch(record.completedAt)),
      text = record.taskText,
      done = false,
      result = null,
      session = record;
}

/// Dated work and plan steps have separate denominators. A step may span days.
class ProjectOverview {
  ProjectOverview(GoalItem goal)
    : steps = {
        for (final step in goal.plan) step.id: GoalStepProgress(step, []),
      };

  final Map<String, GoalStepProgress> steps;
  final List<DatedTask> tasks = [];
  final List<MissionRecord> _sessions = [];
  int completed = 0;
  int focusedMs = 0;

  // Assignments belong to the current account. Never cache them in the index.
  List<ProjectActivity> recent(String? Function(String) assignment) {
    final items = <ProjectActivity>[];
    final seen = <String>{};
    // Each receipt belongs to one task, even if it moved between days.
    for (final row in tasks) {
      if (row.task.status == TaskStatus.stopped) continue;
      final id = row.task.id;
      final state = seen.contains(id) ? null : assignment(id);
      final result = state == 'Approved' || state == 'Awaiting review'
          ? state
          : null;
      if (result != null) seen.add(id);
      if (row.task.status == TaskStatus.done || result != null) {
        items.add(ProjectActivity.task(row, result));
      }
      if (items.length == 5) break;
    }
    items.addAll(_sessions.map(ProjectActivity.focus));
    items.sort((a, b) {
      final day = b.day.compareTo(a.day);
      if (day != 0) return day;
      return (b.session?.completedAt ?? 0).compareTo(
        a.session?.completedAt ?? 0,
      );
    });
    return items.take(5).toList();
  }

  ({DatedTask row, String? state})? next(String? Function(String) assignment) {
    ({DatedTask row, String? state})? best;
    var priority = 4;
    for (final row in tasks) {
      if (row.task.closed) continue;
      final state = assignment(row.task.id);
      final rank = switch (state) {
        'Awaiting review' => 0,
        null => 1,
        'In progress' => 2,
        _ => 3,
      };
      if (rank < priority ||
          (rank == priority && row.date.compareTo(best!.row.date) < 0)) {
        best = (row: row, state: state);
        priority = rank;
      }
    }
    return best;
  }
}

/// Mirror tasksForGoal across all projects in one pass. Count a nested task
/// only when it begins a different project from its parent.
Map<String, ProjectOverview> projectOverviews(
  List<GoalItem> goals,
  Map<String, List<Task>> days,
  List<MissionRecord> history,
) {
  final projects = {for (final goal in goals) goal.id: ProjectOverview(goal)};
  final legacy = <String, String>{};
  for (final goal in goals) {
    for (final step in goal.plan) {
      legacy.putIfAbsent(step.id, () => goal.id);
    }
  }
  void visit(String date, Task task, String? parent) {
    final id = task.goalId ?? legacy[task.id] ?? parent;
    final project = projects[id];
    if (task.goalId != null || legacy.containsKey(task.id)) {
      project?.steps[task.goalStepId ?? task.id]?.tasks.add(
        DatedTask(date, task),
      );
    }
    if (project != null && id != parent) {
      project.tasks.add(DatedTask(date, task));
      if (task.status == TaskStatus.done) project.completed++;
    }
    for (final child in task.subtasks) {
      visit(date, child, id);
    }
  }

  final newest = days.keys.toList()..sort((a, b) => b.compareTo(a));
  for (final day in newest) {
    for (final task in days[day]!) {
      visit(day, task, null);
    }
  }
  for (final mission in history) {
    final project = projects[mission.goalId];
    if (project != null &&
        (mission.focusedMs ?? 0) > 0 &&
        mission.completedAt.abs() <= 8640000000000000) {
      project.focusedMs += mission.focusedMs!;
      project._sessions.add(mission);
    }
  }
  return projects;
}
