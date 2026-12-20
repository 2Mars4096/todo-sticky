import { ui } from './interfaceLocale'
import { albumCurationBrief, curateAlbumResults, type AlbumIdentity } from './albumCuration'
import { runSharedTodoAgent, usesDianeOpenRouter } from './cloudAccount'
import { invoke } from './notebookCommand'
import { isTauri } from '@tauri-apps/api/core'
import { partialObjects, partialSteps } from './aiStream'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import type {
  AggregatedTask,
  Task,
  AppSettings,
  AlbumRecommendationResult,
  StarFocusState,
  ExtractedTaskDate,
  TaskMutationResult,
} from './types'

const pendingWrites = new Set<Promise<unknown>>()

function persist<T>(request: Promise<T>): Promise<T> {
  pendingWrites.add(request)
  void request.then(
    () => pendingWrites.delete(request),
    () => pendingWrites.delete(request),
  )
  return request
}

export async function waitForPendingWrites(): Promise<void> {
  while (pendingWrites.size) await Promise.all([...pendingWrites])
}

async function agentCall<T>(action: string, input: unknown, nativeCommand: string, nativeArgs: unknown): Promise<T> {
  const settings=await invoke<AppSettings>('get_settings')
  if(!usesDianeOpenRouter(settings.provider, settings.apiBase))return invoke<T>(nativeCommand,nativeArgs as Record<string,unknown>)
  const folder=settings.kbPath||await invoke<string>('cloud_task_folder')
  return runSharedTodoAgent<T>(action,input,folder)
}

export const api = {
  extractTaskApi: (request: { date?: string; fromDate?: string; toDate?: string; all?: boolean; skipUnavailable?: boolean; canonicalDates?: boolean }) =>
    invoke<{ dates: ExtractedTaskDate[]; unavailableFiles?: string[] }>('task_api_extract', { request }),

  createTaskApi: (request: {
    date: string
    text: string
    status?: Task['status']
    subtasks?: { text: string; status?: Task['status'] }[]
    parentId?: string
    expectedRevision?: string
  }) => invoke<TaskMutationResult>('task_api_create', { request }),

  updateTaskApi: (request: {
    date: string
    id: string
    text?: string
    status?: Task['status']
    expectedRevision?: string
  }) => invoke<TaskMutationResult>('task_api_update', { request }),

  deleteTaskApi: (request: {
    date: string
    id: string
    expectedRevision?: string
  }) => invoke<TaskMutationResult>('task_api_delete', { request }),

  getTasks: (dateStr: string) =>
    invoke<{ tasks: AggregatedTask[]; filePath?: string; weekStart?: string; revision?: string }>('get_tasks', { dateStr }),

  saveTasks: (data: { filePath: string; dateStr: string; tasks: Task[]; expectedRevision?: string }) =>
    persist(invoke<{ ok: boolean; revision?: string }>('save_tasks', data)),

  createDateSection: (data: { dateStr: string; tasks: Task[] }) =>
    persist(invoke<{ filePath: string; weekStart: string; revision?: string }>('create_date_section', data)),

  appendTasksToDate: (data: { dateStr: string; tasks: Task[] }) =>
    persist(invoke<{ filePath: string; weekStart: string }>('append_tasks_to_date', data)),

  pushTask: (data: {
    fromDate: string
    toDate: string
    taskText: string
    subtaskTexts: string[]
    parentTaskText?: string
    taskSnapshot?: Task
    parentSnapshot?: Task
  }) =>
    persist(invoke<{ ok: boolean; filePath: string }>('push_task', data)),

  listWeeklyFiles: () =>
    invoke<string[]>('list_weekly_files'),

  /** With onSteps and a direct provider in the app, finished steps arrive while the model writes them. */
  llmBreakdown: async (data: { taskText: string; existingSubtasks: string[]; suggestFinish?: boolean; draftBrief?: boolean; suggestBrief?: boolean }, onSteps?: (steps: string[]) => void) => {
    type Breakdown = { finishSuggestion?: string; brief?: unknown; subtasks: { text: string; estimatedMinutes?: number; machineTask?: boolean }[] }
    if (!onSteps || !isTauri()) return agentCall<Breakdown>('breakdown',data,'llm_breakdown',data)
    const settings=await invoke<AppSettings>('get_settings')
    if (usesDianeOpenRouter(settings.provider, settings.apiBase)) return agentCall<Breakdown>('breakdown',data,'llm_breakdown',data)
    const streamId=crypto.randomUUID()
    let shown=0
    const stop=await listen<{ id: string; text: string }>('llm-stream', event => {
      if (event.payload.id!==streamId) return
      const steps=partialSteps(event.payload.text)
      if (steps.length>shown) { shown=steps.length; onSteps(steps) }
    })
    try { return await invoke<Breakdown>('llm_breakdown',{ ...data, streamId }) }
    finally { stop() }
  },

  /** With onBlocks and a direct provider in the app, finished plan blocks arrive while the model writes them. */
  llmSchedule: async (data: { tasks: AggregatedTask[]; machines: AppSettings['machines']; dateStr: string; availableStart: string; availableEnd: string }, onBlocks?: (blocks: Record<string, unknown>[]) => void) => {
    if (!onBlocks || !isTauri()) return agentCall<unknown>('schedule',data,'llm_schedule',data)
    const settings=await invoke<AppSettings>('get_settings')
    if (usesDianeOpenRouter(settings.provider, settings.apiBase)) return agentCall<unknown>('schedule',data,'llm_schedule',data)
    const streamId=crypto.randomUUID()
    let shown=0
    const stop=await listen<{ id: string; text: string }>('llm-stream', event => {
      if (event.payload.id!==streamId) return
      const blocks=partialObjects(event.payload.text,'schedule')
      if (blocks.length>shown) { shown=blocks.length; onBlocks(blocks) }
    })
    try { return await invoke<unknown>('llm_schedule',{ ...data, streamId }) }
    finally { stop() }
  },

  llmProjectPlan: (request: unknown) => agentCall<unknown>('project',request,'llm_project_plan',{request}),

  llmRecommendAlbums: async ({ tasks, excludeAlbums = [] }: { tasks: unknown[]; excludeAlbums?: AlbumIdentity[] }) => {
    const data = { tasks, excludeAlbums }
    const result = await agentCall<AlbumRecommendationResult>(
      'albums', { ...data, curation: albumCurationBrief }, 'llm_recommend_albums', data,
    )
    const albums = curateAlbumResults(result?.albums, excludeAlbums)
    if (!albums.length) throw new Error(ui("The AI provider returned no album recommendations"))
    return { summary: typeof result.summary === 'string' ? result.summary : '', albums }
  },

  getSettings: () =>
    invoke<AppSettings>('get_settings'),

  saveSettings: (settings: AppSettings) =>
    persist(invoke<{ ok: boolean }>('save_settings', { settings })),

  getStarFocusState: () =>
    invoke<StarFocusState | null>('get_star_focus_state'),

  saveStarFocusState: (state: StarFocusState) =>
    persist(invoke<{ ok: boolean }>('save_star_focus_state', { state })),

  testConnection: (settings: { provider: string; apiBase: string; apiKey: string; model: string; preferDianeCredentials?: boolean }) =>
    usesDianeOpenRouter(settings.provider, settings.apiBase) ? runSharedTodoAgent('breakdown',{taskText:'Connection test: return one step named Connected. Do not use tools.',existingSubtasks:[]}).then(()=>({ok:true,message:ui("pipedreams connected. Requests use your shared account limits.")})) : invoke<{ ok: boolean; message: string }>('test_connection', { settings }),

  dianeCredentialStatus: (provider: string, endpoint: string) =>
    invoke<boolean>('diane_credential_status', { provider, endpoint }),

  checkFirstRun: () =>
    invoke<boolean>('check_first_run'),

  selectFolder: () =>
    invoke<string | null>('select_folder'),

  onFileChanged: (cb: () => void): (() => void) => {
    let disposed = false
    if (!isTauri()) return () => {}
    let unlisten: UnlistenFn | null = null
    void listen('file-changed', () => { if (!disposed) cb() }).then(fn_ => {
      if (disposed) fn_()
      else unlisten = fn_
    }).catch(error => {
      if (!disposed) console.error('Could not watch task file changes:', error)
    })
    return () => { disposed = true; unlisten?.(); unlisten = null }
  },
}
