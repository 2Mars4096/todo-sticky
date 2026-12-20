import { createContext, useContext, useMemo } from 'react'
import { taskResolver, type DraftField } from './taskBrief'
import type { AggregatedTask } from './types'

export interface DraftState { drafting: boolean; error?: string; drafted?: number }
export interface BriefContextValue {
  /** The listed tasks: today's and those carried from earlier days. */
  tasks: AggregatedTask[]
  drafts: Record<string, DraftState>
  /** Starts one draft for a task; `busy` names fields being typed in when it lands. */
  draft: (taskId: string, busy: () => ReadonlySet<DraftField>) => void
  /** False while synced to a host that cannot store briefs: no brief UI, no brief writes. */
  enabled: boolean
}
/** Read only by an open brief and the run controls of a selected task, never by every row. */
export const BriefContext = createContext<BriefContextValue | undefined>(undefined)

export const useBriefsEnabled = () => useContext(BriefContext)?.enabled === true

export function useDependencyResolver() {
  const tasks = useContext(BriefContext)?.tasks
  return useMemo(() => taskResolver(tasks ?? []), [tasks])
}
