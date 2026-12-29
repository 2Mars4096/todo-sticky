import { ui } from './interfaceLocale'
import type { Task } from './types'
import { briefSnapshot } from './taskBrief'

export const workspacePath = '/api/connected-apps/workspaces'
const idPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/
export interface Membership { id: string; name: string; role: 'viewer' | 'editor' }
export async function editorWorkspaces(get: (path: string) => Promise<any>) {
  const found = new Map<string, Membership>()
  const cursors = new Set<string>()
  let cursor = ''
  do {
    const page = await get(workspacePath + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''))
    if (!Array.isArray(page?.workspaces)) throw Error(ui("Could not read workspace memberships."))
    for (const row of page.workspaces) {
      if (row?.role === 'editor' && typeof row.id === 'string' && idPattern.test(row.id) && typeof row.name === 'string') found.set(row.id, row)
    }
    cursor = page.nextCursor ?? ''
    if (typeof cursor !== 'string' || (cursor && (!idPattern.test(cursor) || cursors.has(cursor)))) throw Error(ui("Could not finish loading workspaces."))
    cursors.add(cursor)
  } while (cursor)
  return [...found.values()]
}

const selectionKey = (uid: string) => 'dockit-workspace-v1:dear-diane-202610:' + uid
export function selectedWorkspace(uid: string) {
  const id = localStorage.getItem(selectionKey(uid))
  if (id && !idPattern.test(id)) throw Error(ui("Choose a valid pipedreams workspace in Account."))
  return id || ''
}
export function chooseWorkspace(uid: string, id: string) {
  if (id && !idPattern.test(id)) throw Error(ui("Invalid workspace."))
  if (id) localStorage.setItem(selectionKey(uid), id)
  else localStorage.removeItem(selectionKey(uid))
  window.dispatchEvent(new Event(workspaceChanged))
}
/** Fired when the chosen workspace changes, so task briefs can show whether a destination is set. */
export const workspaceChanged = 'dockit-workspace-changed'

async function assignmentId(uid: string, workspace: string, date: string, taskId: string, assigneeUid: string) {
  const identity = JSON.stringify(['dockit-v1', uid, workspace, date, taskId, assigneeUid])
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity)))
  bytes[6] = (bytes[6] & 15) | 128
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes.slice(0,16), n => n.toString(16).padStart(2,'0')).join('')
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-')
}

export async function taskAssignment(uid: string, workspace: string, date: string, task: Task, assigneeUid: string) {
  if (!idPattern.test(workspace)) throw Error(ui("Choose a workspace."))
  const lines: string[] = [task.text.trim()]
  const steps = (items: Task[], indent: string) => {
    for (const item of items) { lines.push(indent + '- ' + item.text); steps(item.subtasks, indent + '  ') }
  }
  steps(task.subtasks, '')
  const instructions = lines.join('\n')
  if (!lines[0] || [...instructions].length > 12000 || [...assigneeUid].length > 128) throw Error(ui("Use a task of at most 12,000 characters including its steps, and a valid member UID if you specify a recipient."))
  const id = await assignmentId(uid, workspace, date, task.id, assigneeUid)
  // The brief is an added field; the id and existing fields stay as they were.
  const brief = briefSnapshot(task.finish)
  return {id, path: workspacePath + '/' + workspace + '/shiprite/assignments',
    body: {id, source: {app:'dockit', workspaceId:workspace, date, taskId:task.id}, title: [...lines[0]].slice(0, 200).join(''), instructions, assigneeUid: assigneeUid || null, ...(brief ? {brief} : {})}}
}

export const assignmentStates = {
  ready: 'Ready to start', working: 'In progress', review: 'Awaiting review', approved: 'Approved',
} as const
export function assignmentReceipt(value: any, id: string, workspace: string) {
  if (value?.id !== id || value.workspaceId !== workspace || !Object.prototype.hasOwnProperty.call(assignmentStates, value.state) ||
      !Number.isSafeInteger(value.revision) || value.revision < 1)
    throw Error(ui("Shiprite did not confirm this assignment. Check status or retry with the same task and recipient."))
  return {state: value.state as keyof typeof assignmentStates, label: assignmentStates[value.state as keyof typeof assignmentStates], revision: value.revision as number,
    url: 'https://shiprite.pipedreams.work/?workspace=' + encodeURIComponent(workspace) + '&assignment=' + id}
}
/**
 * The last confirmed assignment of each task, kept on this device per account. The
 * assignment id includes the date the task had when it was assigned, so a moved task
 * keeps using that date and stays linked to the same Shiprite assignment.
 */
export interface SavedAssignment { workspace: string; assigneeUid: string; date: string; id: string; state: keyof typeof assignmentStates; revision: number; at: string }
const assignmentsKey = (uid: string) => 'dockit-assignments-v1:dear-diane-202610:' + uid
export const assignmentsChanged = 'dockit-assignments-changed'
export function savedAssignments(uid: string): Record<string, SavedAssignment> {
  try {
    const value = JSON.parse(localStorage.getItem(assignmentsKey(uid)) ?? '{}')
    return Object.fromEntries(Object.entries(value as Record<string, SavedAssignment>).filter(([, row]) => row && typeof row.id === 'string'
      && idPattern.test(row.workspace) && typeof row.assigneeUid === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date)
      && Object.prototype.hasOwnProperty.call(assignmentStates, row.state) && Number.isSafeInteger(row.revision)))
  } catch { return {} }
}
export function assignedDate(uid: string, workspace: string, taskId: string, assigneeUid: string, date: string) {
  const saved = savedAssignments(uid)[taskId]
  return saved && saved.workspace === workspace && saved.assigneeUid === assigneeUid ? saved.date : date
}
export function saveAssignment(uid: string, taskId: string, row: SavedAssignment) {
  // Keep the newest 500; the assignment itself always stays in Shiprite.
  const rows = Object.entries({...savedAssignments(uid), [taskId]: row}).sort(([,a],[,b]) => a.at < b.at ? 1 : -1).slice(0, 500)
  persistAssignments(uid, Object.fromEntries(rows))
}

function persistAssignments(uid: string, rows: Record<string, SavedAssignment>) {
  try { localStorage.setItem(assignmentsKey(uid), JSON.stringify(rows)); window.dispatchEvent(new Event(assignmentsChanged)) }
  catch { /* The receipt stays on screen; only the shortcut on the task row is missing. */ }
}

/** Discover receipts created on other devices, without requesting any task content.
 * An incomplete page set cannot prove a task has only one assignment. */
export async function discoverAssignments(uid: string, workspace: string, get: (path: string) => Promise<any>, isCurrent: () => boolean) {
  if (!idPattern.test(workspace) || !isCurrent() || selectedWorkspace(uid) !== workspace) return false
  const candidates = new Map<string, SavedAssignment | null>()
  const cursors = new Set<string>()
  const base = workspacePath + '/' + workspace + '/shiprite/assignments/receipts?limit=100'
  let cursor = ''
  do {
    const page = await get(base + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''))
    if (!isCurrent() || !Array.isArray(page?.items) || page.truncated || page.items.length > 100) return false
    for (const row of page.items) {
      if (row?.workspaceId !== workspace || typeof row.taskId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(row.taskId)) return false
      const {taskId, date} = row
      if (candidates.has(taskId)) {
        candidates.set(taskId, null)
        continue
      }
      candidates.set(taskId, null)
      if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date))
        || new Date(date).toISOString().slice(0,10) !== date
        || (row.assigneeUid !== null && (typeof row.assigneeUid !== 'string' || [...row.assigneeUid].length > 128))) continue
      const assigneeUid = row.assigneeUid ?? ''
      const id = await assignmentId(uid, workspace, date, taskId, assigneeUid)
      if (row.id !== id) continue
      const {state, revision} = assignmentReceipt(row, id, workspace)
      candidates.set(taskId, {workspace, assigneeUid, date, id, state, revision, at: new Date().toISOString()})
    }
    cursor = page.next_cursor ?? ''
    if (typeof cursor !== 'string' || cursor.length > 256 || cursors.has(cursor)) return false
    cursors.add(cursor)
    if (cursor && cursors.size >= 5) return false
  } while (cursor)
  if (!isCurrent() || selectedWorkspace(uid) !== workspace) return false
  // Re-read after all asynchronous work. An explicit reassignment wins over discovery.
  const saved = new Map(Object.entries(savedAssignments(uid)))
  let changed = false
  for (const [taskId, row] of candidates) {
    if (!row) continue
    const old = saved.get(taskId)
    if (old ? old.id !== row.id || old.workspace !== workspace || old.revision > row.revision ||
      (old.revision === row.revision && old.state !== row.state) : saved.size >= 500) continue
    saved.set(taskId, row)
    changed = true
  }
  if (changed) persistAssignments(uid, Object.fromEntries(saved))
  // A previously saved exact link can still be checked even when the list
  // contains multiple assignments for that task or omitted a legacy row.
  return [...saved].every(([taskId, row]) => row.workspace !== workspace || row.state === 'approved' ||
    candidates.get(taskId)?.id === row.id)
}

export function datedNotebookTask(id: string) {
  const match = /^notebook\.(\d{4}-\d{2}-\d{2})\.([A-Za-z0-9_-]{1,128})$/.exec(id)
  return match ? {date:match[1],taskId:match[2]} : null
}

/** A single local task needs no chooser; stale explicit requests must not pick another task. */
export function assignmentTaskSelection(keys: string[], requested = '') {
  if (requested) return keys.includes(requested) ? requested : ''
  return keys.length === 1 ? keys[0] : ''
}
