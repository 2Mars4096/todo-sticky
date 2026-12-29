import { ui } from './interfaceLocale'
import { invoke } from '@tauri-apps/api/core'

export type DianeStatus = 'queued' | 'running' | 'attention' | 'ready' | 'stopped' | 'failed'
export interface DianeResult {
  request_id: string
  task_key: string
  session_id: string
  workflow_id: string
  project_name: string
  run_id?: string
  status: DianeStatus
  /** Present only when Shiprite confirms the type of a live request. */
  attention_kind?: 'permission' | 'reply'
  summary: string
  artifacts: Record<string, unknown>[]
  updated_at: string
  stopping: boolean
}
/** The task's brief at dispatch time; an added field that older Shiprite versions ignore. */
export interface DianeBrief {
  outcome?: string
  deliverable?: string
  doneWhen?: string
  inputs?: { text: string; done: boolean }[]
  dependsOn?: string[]
}
export interface DianeDispatch {
  request_id: string
  task_key: string
  text: string
  parent: string
  steps: string[]
  project_id: string
  brief?: DianeBrief
}
export interface DianeReceipt {
  request: DianeDispatch
  result?: DianeResult
  error?: string
  checkedAt?: string
}
export interface DianeProjects {
  version: number
  projects: { id: string; name: string; root: string }[]
  active_project_id: string | null
  selected_project_id?: string
}
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function validResult(value: unknown): value is DianeResult {
  return record(value)
    && ['request_id', 'task_key', 'session_id', 'workflow_id', 'project_name', 'summary', 'updated_at'].every(key => typeof value[key] === 'string')
    && typeof value.status === 'string' && Object.prototype.hasOwnProperty.call(statusLabels, value.status)
    && Array.isArray(value.artifacts) && value.artifacts.every(record)
    && (value.stopping === undefined || typeof value.stopping === 'boolean')
}

export function readDianeReceipts(raw: string | null): Record<string, DianeReceipt> {
  const parsed: unknown = JSON.parse(raw || '{}')
  if (!record(parsed) || Object.values(parsed).some(value => {
    if (!record(value) || !record(value.request)) return true
    const request = value.request
    return !['request_id', 'task_key', 'text', 'parent', 'project_id'].every(key => typeof request[key] === 'string')
      || !request.request_id || !request.task_key
      || !Array.isArray(request.steps) || !request.steps.every(step => typeof step === 'string')
      || (request.brief !== undefined && !record(request.brief))
      || (value.result !== undefined && !validResult(value.result))
      || (value.error !== undefined && typeof value.error !== 'string')
      || (value.checkedAt !== undefined && typeof value.checkedAt !== 'string')
  })) throw Error(ui("Invalid saved Shiprite links"))
  return parsed as unknown as Record<string, DianeReceipt>
}

export async function dianeRequest<T>(action: string, requestId?: string, body?: unknown): Promise<T> {
  const value: unknown = await invoke('diane_request', { action, requestId, body })
  if (action === 'projects' || action === 'choose-project') {
    if (!record(value) || value.version !== 1 || !Array.isArray(value.projects)
      || !value.projects.every(project => record(project) && ['id', 'name', 'root'].every(key => typeof project[key] === 'string'))
      || (value.active_project_id !== null && typeof value.active_project_id !== 'string')) {
      throw Error(ui("Shiprite returned incompatible project data. Dockit remains available."))
    }
  } else if (['dispatch', 'status', 'stop'].includes(action) && !validResult(value)) {
    throw Error(ui("Shiprite returned incompatible status data. Dockit remains available."))
  }
  return value as T
}
export const statusLabels: Record<DianeStatus, string> = {
  get queued(){return ui('Queued')}, get running(){return ui('Running')}, get attention(){return ui('Needs input')},
  get ready(){return ui('Finished · Review')}, get stopped(){return ui('Stopped')}, get failed(){return ui('Failed')},
}

/** Only the linked session can accept a reply or authorize an operation. */
export function localShortcut(result: DianeResult) {
  if (result.stopping) return ui("Open in Shiprite")
  if (result.status === 'attention') {
    if (result.attention_kind === 'permission') return ui("Review permission")
    if (result.attention_kind === 'reply') return ui("Reply")
  }
  if (result.status === 'ready') return ui("Review")
  if (result.status === 'queued') return ui("Open in Shiprite")
  return ui("Follow up")
}

/** Carried rows decorate IDs for rendering; session identity uses the stored task ID. */
export function dianeReceiptKey(entries: Record<string, DianeReceipt>, folder: string, date: string, id: string): string {
  const taskId = id.startsWith(date + ':') ? id.slice(date.length + 1) : id
  const canonicalKey = `${folder}|${date}|${taskId}`
  if (entries[canonicalKey]) return canonicalKey
  const candidates = Object.keys(entries).filter(key => {
    const parts = key.split('|'), savedId = parts.pop()!, savedDate = parts.pop()!
    return parts.join('|') === folder && (savedId.startsWith(savedDate + ':') ? savedId.slice(savedDate.length + 1) : savedId) === taskId
  })
  const sameDay = candidates.filter(key => key.split('|').slice(-2, -1)[0] === date)
  if (sameDay.length === 1) return sameDay[0]
  // Follow a uniquely identified moved task, never guess between different runs.
  return !sameDay.length && candidates.length === 1 ? candidates[0] : canonicalKey
}
