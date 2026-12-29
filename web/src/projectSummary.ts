import type { ArchiveRow } from './taskArchive'
import type { StarFocusMissionRecord } from './types'
import type { SavedAssignment } from './suiteWorkspace'

/** Count dated work once per project root. A nested assignment can still need review. */
export function projectSummary(rows: ArchiveRow[], goalId: string, state?: (id: string) => SavedAssignment['state'] | undefined) {
  let completed = 0, open = 0
  let review: ArchiveRow | undefined, next: ArchiveRow | undefined, working: ArchiveRow | undefined
  for (const row of rows) {
    if (row.goalId !== goalId || row.task.status === 'stopped') continue
    const root = row.parentGoalId !== goalId
    if (row.task.status === 'done') {
      if (root) completed++
      continue
    }
    if (root) open++
    const assignment = state?.(row.task.id)
    if (assignment === 'review') review ??= row
    if (assignment === 'working') working ??= row
    if (root && !assignment && (!next || row.date < next.date)) next = row
  }
  return { completed, open, review, next, working }
}

export function projectMinutes(missions: StarFocusMissionRecord[], goalId: string) {
  const ms = missions.reduce((sum, mission) => mission.goalId === goalId && mission.focusedMs && mission.focusedMs > 0
    ? sum + mission.focusedMs : sum, 0)
  return Math.floor(ms / 60000)
}

type Activity =
  | { day: string; text: string; focusedMs: number; completedAt: number }
  | { day: string; text: string; done: boolean; result?: 'review' | 'approved' }

/** Task dates are notebook keys. Only a measured session has a completion time. */
export function projectActivity(
  work: ArchiveRow[], missions: StarFocusMissionRecord[], goalId: string,
  state: (id: string) => SavedAssignment['state'] | undefined,
) {
  const items: Activity[] = []
  const seen = new Set<string>()
  // projectUnits preserves the newest-first archive order. A moved task has one receipt.
  for (const { date, task, goalId: project } of work) {
    if (project !== goalId || task.status === 'stopped') continue
    const status = seen.has(task.id) ? undefined : state(task.id)
    const result = status === 'review' || status === 'approved' ? status : undefined
    if (result) seen.add(task.id)
    const done = task.status === 'done'
    if (done || result) items.push({ day: date, text: task.text, done, result })
    if (items.length === 5) break
  }
  for (const mission of missions) {
    const { completedAt, focusedMs } = mission
    if (mission.goalId !== goalId || !focusedMs || focusedMs < 0) continue
    const date = new Date(completedAt)
    if (!Number.isFinite(date.getTime())) continue
    const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2,'0')).join('-')
    items.push({ day, text: mission.taskText, focusedMs, completedAt })
  }
  return items.sort((a,b) => b.day.localeCompare(a.day)
    || ('completedAt' in b ? b.completedAt : 0) - ('completedAt' in a ? a.completedAt : 0)).slice(0,5)
}
