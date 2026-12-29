export interface BriefInput { id: string; text: string; done: boolean }

/** What a task should produce and still needs; "done when" stays in FinishPromise.doneWhen. */
export interface TaskBrief {
  outcome?: string
  deliverable?: string
  inputs?: BriefInput[]
  /** Stored task ids; a dependency is finished when its task is done. */
  dependsOn?: string[]
}

export interface FinishPromise {
  doneWhen?: string
  by?: string
  originalBy?: string
  deadlineChanges?: { from: string | null; to: string | null; at: string }[]
  reviewReady?: boolean
  brief?: TaskBrief
}

export interface Task {
  finish?: FinishPromise
  goalId?: string
  goalStepId?: string
  id: string
  text: string
  status: 'todo' | 'done' | 'partial' | 'question' | 'stopped'
  subtasks: Task[]
}

export interface DatedTask extends Task {
  sourceDate: string
}

export interface AggregatedTask {
  finish?: FinishPromise
  goalId?: string
  goalStepId?: string
  sourceDate?: string
  originalId?: string
  id: string
  text: string
  status: 'todo' | 'done' | 'partial' | 'question' | 'stopped'
  todaySubtasks: Task[]
  otherSubtasks: DatedTask[]
}

export interface ExtractedTaskDate {
  date: string
  tasks: Task[]
  filePath: string
  weekStart: string
  revision: string
}

export interface TaskMutationResult {
  ok: boolean
  date: string
  task: Task
  filePath: string
  weekStart: string
  revision: string
}

export type ViewMode = 'all' | 'today'
export type GoalCategory = 'targets' | 'recurring'

export type Provider = 'diane' | 'codex' | 'moonshot' | 'openrouter' | 'openai' | 'anthropic' | 'gemini' | 'custom'

export interface ProviderProfile {
  apiBase: string
  apiKey: string
  model: string
}

export interface AppSettings {
  provider: Provider
  providerChosen?: boolean
  apiBase: string
  apiKey: string
  model: string
  providerProfiles: Partial<Record<Provider, ProviderProfile>>
  connectDiane?: boolean
  preferDianeCredentials?: boolean
  dianeProviders?: Provider[]
  kbPath: string
  // Native-only, computed on load. The default notebook may have been relocated.
  defaultKbPath?: string
  defaultNotebookScope?: string
  machines: { name: string; type: string; specs?: string; capabilities?: string[] }[]
}

export interface AlbumRecommendation {
  title: string
  artist: string
  year?: number
  fit: string
  bestFor: string
}

export interface AlbumRecommendationResult {
  summary: string
  albums: AlbumRecommendation[]
}

export interface GoalPlanStep {
  id: string
  text: string
}

export interface GoalItem {
  id: string
  text: string
  done: boolean
  plan?: GoalPlanStep[]
}

export interface GoalsState {
  sidebarCollapsed: boolean
  targets: GoalItem[]
  recurring: GoalItem[]
}

export type StarFocusPhase = 'ignition' | 'ascent' | 'heating' | 'staging' | 'orbit'

export interface StarFocusSession {
  goalId?: string
  taskId: string
  taskText: string
  durationMinutes: number
  startedAt: number
  endsAt: number
  pausedAt: number | null
}

export interface StarFocusMissionRecord {
  goalId?: string
  focusedMs?: number
  id: string
  taskId: string
  taskText: string
  durationMinutes: number
  completedAt: number
  vehicleCode: string
  orbitIndex: number
  orbitLabel: string
}

export interface StarFocusState {
  sidebarCollapsed: boolean
  selectedTaskId: string | null
  selectedTaskText: string | null
  sessionDurationMinutes: number
  archiveRetentionLimit: number
  activeSession: StarFocusSession | null
  missionHistory: StarFocusMissionRecord[]
  lastCompletedMissionId: string | null
}
