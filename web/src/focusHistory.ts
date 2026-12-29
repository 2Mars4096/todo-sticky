import { effectiveProject } from './projectPlanning'
import type { AggregatedTask, GoalItem, StarFocusMissionRecord, StarFocusSession, Task } from './types'

/** Capture the project at launch, including inherited links on nested steps. */
export function focusTask(tasks: AggregatedTask[], goals: GoalItem[], id: string) {
  type Match = { text: string; goalId?: string }
  function visit(task: Task | AggregatedTask, parent?: string): Match | undefined {
    const goalId = effectiveProject(task, goals, parent)
    if (task.id === id) return { text: task.text, goalId }
    for (const child of 'todaySubtasks' in task ? task.todaySubtasks : task.subtasks) {
      const found = visit(child, goalId)
      if (found) return found
    }
  }
  for (const task of tasks) {
    const found = visit(task)
    if (found) return found
  }
}

// Move both timer bounds so the pause survives a restart after Resume.
export function resumedSession(session: StarFocusSession, now: number): StarFocusSession {
  if (session.pausedAt === null) return session
  const shift = now - session.pausedAt
  return { ...session, startedAt: session.startedAt + shift, endsAt: session.endsAt + shift, pausedAt: null }
}

export function focusedTime(session: StarFocusSession, completedAt: number) {
  const end = Math.min(session.pausedAt ?? completedAt, session.endsAt)
  return Math.max(0, Math.floor(end - session.startedAt))
}

// Current sync hosts accept exactly the original mission fields.
export function syncMission({ goalId, focusedMs, ...wire }: StarFocusMissionRecord) {
  return wire
}
