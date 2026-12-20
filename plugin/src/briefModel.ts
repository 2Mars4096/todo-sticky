import { ui } from './interfaceLocale'
import type { AggregatedTask, BriefInput, FinishPromise, Task, TaskBrief } from './types'
import type { TaskUndo } from './taskHistory'

/** Shared contract on every client: `finish.brief = { outcome?, deliverable?, inputs?, dependsOn? }`.
 *  Empty fields are omitted, an empty brief is removed, and keys this client does not know are kept. */
export type BriefTextField = 'outcome' | 'deliverable'
export type BriefDraft = { outcome?: string; deliverable?: string; doneWhen?: string; inputs?: string[] }
export type BriefLookup = (id: string) => { text: string; status: Task['status'] } | undefined

const TEXT_LIMIT = 5000
const DRAFT_TEXT_LIMIT = 500
const DRAFT_INPUT_LIMIT = 8

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** Same shape the sync server accepts; unknown keys inside the brief are allowed. */
export function validBrief(value: unknown): boolean {
  if (!isRecord(value)) return false
  const text = (item: unknown, limit: number) => typeof item === 'string' && item.length <= limit
  if (['outcome', 'deliverable'].some(key => key in value && !text(value[key], TEXT_LIMIT))) return false
  const inputs = value.inputs ?? [], depends = value.dependsOn ?? []
  return Array.isArray(inputs) && inputs.length <= 200 && inputs.every(item => isRecord(item) && text(item.id, 128) && Boolean(item.id)
      && text(item.text, TEXT_LIMIT) && typeof item.done === 'boolean')
    && Array.isArray(depends) && depends.length <= 200 && depends.every(id => text(id, 128) && Boolean(id))
}

/** Drop empty fields and return undefined when nothing remains. */
export function normalizeBrief(brief: TaskBrief | undefined): TaskBrief | undefined {
  if (!isRecord(brief)) return undefined
  const result: TaskBrief = {}
  for (const [key, value] of Object.entries(brief)) {
    if (value === undefined) continue
    if (key === 'outcome' || key === 'deliverable') {
      const text = typeof value === 'string' ? value.trim() : ''
      if (text) result[key] = text
    } else if (key === 'inputs') {
      const inputs = Array.isArray(value) ? value.filter((item): item is BriefInput => isRecord(item) && typeof item.id === 'string'
        && typeof item.text === 'string' && Boolean(item.text.trim())).map(item => ({ ...item, text: item.text.trim(), done: item.done === true })) : []
      if (inputs.length) result.inputs = inputs
    } else if (key === 'dependsOn') {
      const ids = Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && Boolean(id)))] : []
      if (ids.length) result.dependsOn = ids
    } else result[key] = value
  }
  return Object.keys(result).length ? result : undefined
}

/** Replace the brief while keeping every other `finish` key, including unknown ones. */
export function withBrief(finish: FinishPromise | undefined, brief: TaskBrief | undefined): FinishPromise | undefined {
  const normalized = normalizeBrief(brief)
  const { brief: _previous, ...rest } = finish ?? {}
  if (normalized) return { ...rest, brief: normalized }
  return finish ? rest : undefined
}

export function patchBrief(finish: FinishPromise | undefined, patch: Partial<TaskBrief>): FinishPromise | undefined {
  return withBrief(finish, { ...finish?.brief, ...patch })
}

/** Lines of the dispatch/copy brief. "Done when" is written by the caller from `doneWhen`. */
export function briefLines(finish: FinishPromise | undefined, lookup?: BriefLookup): string[] {
  const brief = normalizeBrief(finish?.brief)
  if (!brief) return []
  const dependencies = (brief.dependsOn ?? []).map(id => lookup?.(id)?.text).filter((text): text is string => Boolean(text))
  return [
    ...(brief.outcome ? [`Outcome: ${brief.outcome}`] : []),
    ...(brief.deliverable ? [`Deliverable: ${brief.deliverable}`] : []),
    ...(brief.inputs?.length ? ['Inputs:', ...brief.inputs.map(input => `- [${input.done ? 'x' : ' '}] ${input.text}`)] : []),
    ...(dependencies.length ? [`Depends on: ${dependencies.join('; ')}`] : []),
  ]
}

const finished = (status: Task['status']) => status === 'done'

/** The first missing brief item, after the destination. An unknown dependency counts as finished. */
export function briefBlocker(finish: FinishPromise | undefined, lookup: BriefLookup): string | undefined {
  const brief = normalizeBrief(finish?.brief)
  // No brief, no advice: a task without one keeps today's Run row.
  if (!brief) return undefined
  if (!brief.deliverable) return ui("Add a deliverable")
  if (!finish?.doneWhen?.trim()) return ui("Add when it's done")
  const open = (brief.inputs ?? []).filter(input => !input.done).length
  if (open) return ui("{0} inputs still open", [open])
  for (const id of brief.dependsOn ?? []) {
    const task = lookup(id)
    if (task && !finished(task.status)) return ui("Waiting on {0}", [task.text.split('\n')[0]])
  }
  return undefined
}

/** Full ready check in the shared order: destination, deliverable, done when, inputs, dependencies. */
export function readinessBlocker(destination: boolean, finish: FinishPromise | undefined, lookup: BriefLookup): string | undefined {
  if (!normalizeBrief(finish?.brief)) return undefined
  return destination ? briefBlocker(finish, lookup) : ui("Choose a destination")
}

const clip = (value: unknown, limit = DRAFT_TEXT_LIMIT) => typeof value === 'string' ? value.trim().replace(/\s+\n/g, '\n').slice(0, limit).trim() : ''

/** Provider output is a proposal. Keep only bounded text; a missing brief still yields "done when". */
export function parseBriefDraft(value: unknown): BriefDraft {
  const result = isRecord(value) ? value : {}
  const brief = isRecord(result.brief) ? result.brief : {}
  const inputs = Array.isArray(brief.inputs) ? brief.inputs.map(item => clip(isRecord(item) ? item.text : item, 300)).filter(Boolean) : []
  const draft: BriefDraft = {}
  const outcome = clip(brief.outcome), deliverable = clip(brief.deliverable), doneWhen = clip(result.finishSuggestion)
  if (outcome) draft.outcome = outcome
  if (deliverable) draft.deliverable = deliverable
  if (doneWhen) draft.doneWhen = doneWhen
  if (inputs.length) draft.inputs = [...new Set(inputs)].slice(0, DRAFT_INPUT_LIMIT)
  return draft
}

export type BriefDraftField = keyof BriefDraft

/** Fill only empty fields; anything the person wrote, before or during the request, wins. */
export function fillEmptyBrief(finish: FinishPromise | undefined, draft: BriefDraft, newId: () => string, skip: ReadonlySet<BriefDraftField> = new Set()) {
  const brief = normalizeBrief(finish?.brief) ?? {}
  const patch: Partial<TaskBrief> = {}
  const filled: BriefDraftField[] = []
  if (draft.outcome && !brief.outcome && !skip.has('outcome')) { patch.outcome = draft.outcome; filled.push('outcome') }
  if (draft.deliverable && !brief.deliverable && !skip.has('deliverable')) { patch.deliverable = draft.deliverable; filled.push('deliverable') }
  if (draft.inputs?.length && !brief.inputs?.length && !skip.has('inputs')) {
    patch.inputs = draft.inputs.map(text => ({ id: newId(), text, done: false })); filled.push('inputs')
  }
  let next = filled.length ? patchBrief(finish, patch) : finish
  if (draft.doneWhen && !finish?.doneWhen?.trim() && !skip.has('doneWhen')) {
    next = { ...next, doneWhen: draft.doneWhen.slice(0, TEXT_LIMIT), reviewReady: false }; filled.push('doneWhen')
  }
  return { finish: next, filled }
}

/** Apply a draft as one Undo step. Undo restores the earlier brief only while the drafted one is untouched. */
export function applyBriefDraftWithUndo(tasks: AggregatedTask[], date: string, taskId: string, draft: BriefDraft, newId: () => string, skip?: ReadonlySet<BriefDraftField>) {
  const before = tasks.find(task => task.id === taskId)
  if (!before || before.status === 'done' || before.status === 'stopped') return null
  const change = fillEmptyBrief(before.finish, draft, newId, skip)
  if (!change.filled.length) return null
  const after: AggregatedTask = { ...before, finish: change.finish }
  const undo: TaskUndo = { kind: 'plan', date, label: ui("Brief drafted"), before: [before], after: [after] }
  return { tasks: tasks.map(task => task.id === taskId ? after : task), undo, filled: change.filled }
}

/** Ready-check lookup over the loaded list; carried rows are found by their stored task id. */
export function briefLookup(tasks: AggregatedTask[]): BriefLookup {
  const rows = new Map<string, { text: string; status: Task['status'] }>()
  for (const task of tasks) {
    rows.set(task.originalId ?? task.id, task)
    for (const step of task.todaySubtasks) if (!rows.has(step.id)) rows.set(step.id, step)
  }
  return id => rows.get(id)
}
