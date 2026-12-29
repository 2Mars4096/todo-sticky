import type { AggregatedTask, Task } from './types'
import type { DianeReceipt } from './diane'
import { assignmentReceipt, savedAssignments, saveAssignment, workspacePath, type SavedAssignment } from './suiteWorkspace'

interface Target { id: string; text: string; date?: string }
export function executionTargets(tasks: AggregatedTask[]) {
  const targets: Target[] = []
  const visit = (task: Task | AggregatedTask, date?: string) => {
    if (task.status === 'done' || task.status === 'stopped') return
    const root = 'todaySubtasks' in task
    targets.push({id: root ? task.originalId ?? task.id : task.id, text: task.text, date})
    for (const child of root ? task.todaySubtasks : task.subtasks) visit(child, date)
  }
  for (const task of tasks) visit(task, task.sourceDate)
  return targets
}

type Local = { entries: Record<string, DianeReceipt>; keyFor: (id: string, date?: string) => string; connected: boolean }
export type ExecutionRow = { text: string; priority: number } & (
  { local: string; receipt: DianeReceipt } | { taskId: string; assignment: SavedAssignment; url: string }
)

/** Rebuild only an exact hosted assignment URL, including after approval. */
export function assignmentLink(assignment?: SavedAssignment) {
  if (!assignment || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(assignment.id)
    || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(assignment.workspace)
    || !Number.isSafeInteger(assignment.revision) || assignment.revision < 1) return
  return assignmentReceipt({...assignment, workspaceId: assignment.workspace}, assignment.id, assignment.workspace).url
}

/** A local ready result awaits review. A hosted ready assignment has not started. */
export function executionRows(targets: Target[], local: Local | null, hosted: Record<string, SavedAssignment>) {
  const rows = new Map<string, ExecutionRow>()
  for (const {id, text, date} of targets) {
    if (local?.connected) {
      const key = local.keyFor(id, date)
      const receipt = local.entries[key]
      const result = receipt?.result
      if (result && !receipt.error && !result.stopping && result.status !== 'stopped') {
        const priority = {attention: 0, failed: 1, ready: 2, running: 3, queued: 4}[result.status]
        rows.set('local:' + key, {text, priority, local: key, receipt})
      }
    }
    const assignment = hosted[id]
    if (!assignment || assignment.state === 'approved') continue
    const url = assignmentLink(assignment)
    if (!url) continue
    const priority = {review: 2, working: 3, ready: 4}[assignment.state]
    rows.set('hosted:' + assignment.id, {text, priority, taskId: id, assignment, url})
  }
  return [...rows.values()].sort((a, b) => a.priority - b.priority)
}

/** Late responses must never replace a newer assignment, even after a task moves. */
export async function refreshReceipt(uid: string, taskId: string, row: SavedAssignment, get: (path: string) => Promise<unknown>) {
  const value = await get(workspacePath + '/' + row.workspace + '/shiprite/assignments/' + row.id + '/receipt')
  const next = assignmentReceipt(value, row.id, row.workspace)
  const current = savedAssignments(uid)[taskId]
  if (current?.id !== row.id || current.workspace !== row.workspace || next.revision < current.revision) return
  if (next.revision === current.revision && next.state !== current.state) return
  saveAssignment(uid, taskId, {...current, revision: next.revision, state: next.state, at: new Date().toISOString()})
}
