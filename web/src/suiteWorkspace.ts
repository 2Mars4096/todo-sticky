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

export async function taskAssignment(uid: string, workspace: string, date: string, task: Task, assigneeUid: string) {
  if (!idPattern.test(workspace)) throw Error(ui("Choose a workspace."))
  const lines: string[] = [task.text.trim()]
  const steps = (items: Task[], indent: string) => {
    for (const item of items) { lines.push(indent + '- ' + item.text); steps(item.subtasks, indent + '  ') }
  }
  steps(task.subtasks, '')
  const instructions = lines.join('\n')
  if (!lines[0] || [...instructions].length > 12000 || [...assigneeUid].length > 128) throw Error(ui("Use a task of at most 12,000 characters including its steps, and a valid member UID if you specify a recipient."))
  const identity = JSON.stringify(['dockit-v1', uid, workspace, date, task.id, assigneeUid])
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity)))
  bytes[6] = (bytes[6] & 15) | 128
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes.slice(0,16), n => n.toString(16).padStart(2,'0')).join('')
  const id = [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-')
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
  try { localStorage.setItem(assignmentsKey(uid), JSON.stringify(Object.fromEntries(rows))); window.dispatchEvent(new Event(assignmentsChanged)) }
  catch { /* The receipt stays on screen; only the shortcut on the task row is missing. */ }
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
