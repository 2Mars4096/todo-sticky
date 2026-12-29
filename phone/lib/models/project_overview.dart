import 'goal_progress.dart';
import 'models.dart';

/// Dated work and plan steps have separate denominators. A step may span days.
class ProjectOverview {
  ProjectOverview(GoalItem goal)
    : steps = {
        for (final step in goal.plan) step.id: GoalStepProgress(step, []),
      };

  final Map<String, GoalStepProgress> steps;
  final List<DatedTask> tasks = [];
  int completed = 0;
  int focusedMs = 0;

  // Assignments belong to the current account. Never cache them in the index.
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

  for (final day in days.entries) {
    for (final task in day.value) {
      visit(day.key, task, null);
    }
  }
  for (final mission in history) {
    final project = projects[mission.goalId];
    if (project != null) project.focusedMs += mission.focusedMs ?? 0;
  }
  return projects;
}
