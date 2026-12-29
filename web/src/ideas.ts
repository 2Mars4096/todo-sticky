import { validProjectDate } from './projectPlanning'

export class StaleIdea extends Error {}

export interface Idea {
  id: string
  text: string
  goalId?: string
  // Reserve a date before saving the task. A retry cannot create a second
  // copy on a different day if the app closed between the two writes.
  pendingDate?: string
}

export function readIdeas(key: string): Idea[] {
  const rows = JSON.parse(localStorage.getItem(key) ?? '[]')
  const ids = new Set<string>()
  if (!Array.isArray(rows)) throw new Error()
  for (const row of rows) {
    if (typeof row?.id !== 'string' || !/^idea_[0-9a-f]{32}$/.test(row.id) || ids.has(row.id)
      || typeof row.text !== 'string' || !row.text.trim() || row.text.length > 5000
      || (row.goalId !== undefined && (typeof row.goalId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(row.goalId)))
      || (row.pendingDate !== undefined && (typeof row.pendingDate !== 'string' || !validProjectDate(row.pendingDate)))) {
      throw new Error()
    }
    ids.add(row.id)
  }
  return rows
}

// Always read the latest list. An edit in another window must not silently
// disappear while a task save is in flight.
export function writeIdea(key: string, before?: Idea, after?: Idea): Idea[] {
  const rows = readIdeas(key)
  const index = rows.findIndex(row => row.id === (before ?? after)?.id)
  if (JSON.stringify(rows[index]) !== JSON.stringify(before)) {
    throw new StaleIdea()
  }
  if (index < 0 && after) rows.unshift(after)
  else if (after) rows[index] = after
  else if (index >= 0) rows.splice(index, 1)
  localStorage.setItem(key, JSON.stringify(rows))
  return rows
}
