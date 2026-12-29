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
  return Math.round(ms / 60000)
}
