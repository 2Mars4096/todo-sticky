// A task's brief: what it should produce and what it still needs before an agent can run it.
// Stored as finish.brief beside finish.doneWhen; every client keeps keys it does not know.
import { ui } from './interfaceLocale'
import type { FinishPromise, Task, TaskBrief, BriefInput } from './types'

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''

/** The brief as the interface reads it; malformed values from elsewhere show as empty. */
export function readBrief(finish?: FinishPromise): Required<Pick<TaskBrief, 'inputs' | 'dependsOn'>> & Pick<TaskBrief, 'outcome' | 'deliverable'> {
  const brief: unknown = finish?.brief
  if (!record(brief)) return { inputs: [], dependsOn: [] }
  const inputs = Array.isArray(brief.inputs) ? brief.inputs.filter((item): item is BriefInput =>
    record(item) && typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 128 && typeof item.text === 'string'
    && item.text.length <= 5000 && typeof item.done === 'boolean') : []
  // The shared contract: ids up to 128 characters, texts up to 5000; anything else reads as absent.
  const dependsOn = Array.isArray(brief.dependsOn) ? brief.dependsOn.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 128) : []
  return { outcome: text(brief.outcome) || undefined, deliverable: text(brief.deliverable) || undefined, inputs, dependsOn }
}

/** Empty fields are omitted and an empty brief is removed; keys this client does not know stay. */
export function cleanBrief(brief: TaskBrief | undefined): TaskBrief | undefined {
  if (!record(brief)) return undefined
  const { outcome, deliverable, inputs, dependsOn, ...unknown } = brief
  const next: TaskBrief = { ...unknown }
  if (text(outcome)) next.outcome = text(outcome)
  if (text(deliverable)) next.deliverable = text(deliverable)
  const kept = Array.isArray(inputs) ? inputs.filter(item => record(item) && typeof item.id === 'string' && text(item.text))
    .map(item => ({ ...item, text: text(item.text), done: item.done === true })) : []
  if (kept.length) next.inputs = kept
  const ids = Array.isArray(dependsOn) ? [...new Set(dependsOn.filter(id => typeof id === 'string' && id))] : []
  if (ids.length) next.dependsOn = ids
  return Object.keys(next).length ? next : undefined
}

/** The finish after a brief edit. Other finish keys, known or not, are kept as they are. */
export function finishWithBrief(finish: FinishPromise | undefined, brief: TaskBrief | undefined): FinishPromise {
  const { brief: _old, ...rest } = finish ?? {}
  const cleaned = cleanBrief(brief)
  return cleaned ? { ...rest, brief: cleaned } : rest
}

/** Applies a finish patch the way the task panel saves it: a deadline change keeps its history. */
export function patchFinish(finish: FinishPromise | undefined, patch: Partial<FinishPromise>, at = new Date().toISOString()): FinishPromise {
  const next: FinishPromise = { ...finish, ...patch }
  if ('by' in patch && patch.by !== finish?.by) {
    next.originalBy = finish?.originalBy || finish?.by || patch.by
    next.deadlineChanges = [...(finish?.deadlineChanges ?? []), { from: finish?.by ?? null, to: patch.by || null, at }]
  }
  if ('brief' in patch) {
    const cleaned = cleanBrief(patch.brief)
    if (cleaned) next.brief = cleaned
    else delete next.brief
  }
  return next
}

export interface DependencyState { text: string; status: Task['status'] }
export type ReadinessItem = 'destination' | 'deliverable' | 'doneWhen' | 'inputs' | 'dependencies'
export interface Readiness { item: ReadinessItem; label: string }

/** First line, at most 40 characters, as the drop label names a task. */
export function shortTaskText(value: string) {
  const line = value.split('\n')[0].trim()
  return line.length > 40 ? line.slice(0, 39) + '…' : line
}

/**
 * The first thing that keeps a task from running, or null when it is ready. A dependency
 * is finished when its task is done; an id that no longer resolves counts as finished.
 */
export function briefReadiness(finish: FinishPromise | undefined, destination: boolean, resolve: (id: string) => DependencyState | undefined): Readiness | null {
  const brief = readBrief(finish)
  if (!destination) return { item: 'destination', label: ui("Choose a destination") }
  if (!brief.deliverable) return { item: 'deliverable', label: ui("Add a deliverable") }
  if (!finish?.doneWhen?.trim()) return { item: 'doneWhen', label: ui("Add when it's done") }
  const open = brief.inputs.filter(item => !item.done).length
  if (open) return { item: 'inputs', label: open === 1 ? ui("{0} input still open", [open]) : ui("{0} inputs still open", [open]) }
  for (const id of brief.dependsOn) {
    const task = resolve(id)
    if (task && task.status !== 'done') return { item: 'dependencies', label: ui("Waiting on {0}", [shortTaskText(task.text)]) }
  }
  return null
}

/** Whether the task has a brief at all; the ready line is advisory and only speaks for one. */
export function hasBrief(finish?: FinishPromise) {
  const brief = readBrief(finish)
  return Boolean(brief.outcome || brief.deliverable || brief.inputs.length || brief.dependsOn.length)
}

/** The stored identity of a listed task; carried rows decorate their ids with the source date. */
export const storedTaskId = (task: { id: string; originalId?: string }) => task.originalId ?? task.id

/** Looks up listed tasks by stored id; the first listing of an id wins. */
export function taskResolver(tasks: { id: string; originalId?: string; text: string; status: Task['status'] }[]) {
  const map = new Map<string, DependencyState>()
  for (const task of tasks) {
    const id = storedTaskId(task)
    if (!map.has(id)) map.set(id, { text: task.text, status: task.status })
  }
  return (id: string) => map.get(id)
}

/** The brief sent with a dispatch or assignment, as an added field; absent when there is nothing to say. */
export function briefSnapshot(finish?: FinishPromise) {
  const brief = readBrief(finish)
  const snapshot = {
    ...(brief.outcome ? { outcome: brief.outcome } : {}),
    ...(brief.deliverable ? { deliverable: brief.deliverable } : {}),
    ...(finish?.doneWhen?.trim() ? { doneWhen: finish.doneWhen.trim() } : {}),
    ...(brief.inputs.length ? { inputs: brief.inputs.map(item => ({ text: item.text, done: item.done })) } : {}),
    ...(brief.dependsOn.length ? { dependsOn: brief.dependsOn } : {}),
  }
  return Object.keys(snapshot).length ? snapshot : undefined
}

export interface BriefDraft { outcome?: string; deliverable?: string; doneWhen?: string; inputs?: string[] }

/** What the model is given: the task, its steps, its finish fields and any meeting evidence, as data. */
export function briefDraftContext(task: { text: string; finish?: FinishPromise; steps: { text: string; status: string }[] }, evidence: string[] = []) {
  const brief = readBrief(task.finish)
  const lines = [`Task: ${task.text.trim()}`]
  if (task.steps.length) lines.push('Steps:', ...task.steps.map(step => `- ${step.status === 'done' ? '[done] ' : ''}${step.text.trim()}`))
  if (brief.outcome) lines.push(`Outcome: ${brief.outcome}`)
  if (brief.deliverable) lines.push(`Deliverable: ${brief.deliverable}`)
  if (task.finish?.doneWhen?.trim()) lines.push(`Done when: ${task.finish.doneWhen.trim()}`)
  if (task.finish?.by) lines.push(`Due: ${task.finish.by}`)
  if (brief.inputs.length) lines.push('Inputs:', ...brief.inputs.map(item => `- ${item.done ? '[have] ' : ''}${item.text}`))
  const quotes = evidence.map(quote => quote.trim()).filter(Boolean).slice(0, 8)
  if (quotes.length) lines.push('Meeting evidence:', ...quotes.map(quote => `> ${quote.slice(0, 600)}`))
  return lines.join('\n').slice(0, 8000)
}

/** Reads a drafted brief from the provider's reply. Anything unusable is dropped; nothing usable is an error. */
export function parseBriefDraft(reply: unknown): BriefDraft {
  const source = record(reply) && record(reply.brief) ? reply.brief : reply
  if (!record(source)) throw Error(ui("The provider returned no usable proposal."))
  const field = (value: unknown) => { const found = text(value); return found && found.length <= 500 ? found : undefined }
  const inputs = Array.isArray(source.inputs) ? [...new Set(source.inputs.map(item => text(record(item) ? item.text : item))
    .filter(item => item && item.length <= 300))].slice(0, 8) : []
  // The shared agent answers done-when as its usual finishSuggestion beside the brief.
  const doneWhen = source.doneWhen ?? (record(reply) ? reply.finishSuggestion : undefined)
  const draft: BriefDraft = {
    ...(field(source.outcome) ? { outcome: field(source.outcome) } : {}),
    ...(field(source.deliverable) ? { deliverable: field(source.deliverable) } : {}),
    ...(field(doneWhen) ? { doneWhen: field(doneWhen) } : {}),
    ...(inputs.length ? { inputs } : {}),
  }
  if (!Object.keys(draft).length) throw Error(ui("The provider returned no usable proposal."))
  return draft
}

export type DraftField = 'outcome' | 'deliverable' | 'doneWhen' | 'inputs'

/**
 * Fills only fields that are still empty in the current finish, so anything typed meanwhile wins.
 * `busy` names fields the person is editing right now; they are left alone too.
 */
export function fillEmptyBrief(finish: FinishPromise | undefined, draft: BriefDraft, newId: () => string, busy: ReadonlySet<DraftField> = new Set()) {
  const brief = readBrief(finish)
  const raw: TaskBrief = record(finish?.brief) ? { ...finish!.brief } : {}
  const filled: Partial<Record<DraftField, unknown>> = {}
  let next: FinishPromise = { ...finish }
  if (draft.outcome && !brief.outcome && !busy.has('outcome')) { raw.outcome = draft.outcome; filled.outcome = draft.outcome }
  if (draft.deliverable && !brief.deliverable && !busy.has('deliverable')) { raw.deliverable = draft.deliverable; filled.deliverable = draft.deliverable }
  if (draft.inputs?.length && !brief.inputs.length && !busy.has('inputs')) {
    raw.inputs = draft.inputs.map(value => ({ id: newId(), text: value, done: false }))
    filled.inputs = raw.inputs
  }
  if (draft.doneWhen && !finish?.doneWhen?.trim() && !busy.has('doneWhen')) { next.doneWhen = draft.doneWhen; filled.doneWhen = draft.doneWhen }
  if (!Object.keys(filled).length) return null
  next = finishWithBrief(next, raw)
  return { finish: next, filled }
}

/**
 * Takes back what a draft filled, field by field, and only where the value is still the drafted
 * one. Edits made after the draft stay.
 */
export function undoBriefDraft(finish: FinishPromise | undefined, filled: Partial<Record<DraftField, unknown>>): FinishPromise | undefined {
  if (!finish) return finish
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const raw: TaskBrief = record(finish.brief) ? { ...finish.brief } : {}
  const next: FinishPromise = { ...finish }
  if ('outcome' in filled && same(raw.outcome, filled.outcome)) delete raw.outcome
  if ('deliverable' in filled && same(raw.deliverable, filled.deliverable)) delete raw.deliverable
  if ('inputs' in filled && same(raw.inputs, filled.inputs)) delete raw.inputs
  if ('doneWhen' in filled && same(next.doneWhen, filled.doneWhen)) delete next.doneWhen
  return finishWithBrief(next, raw)
}
