import { ui } from './interfaceLocale'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { suggestionSource, type createTodoApi } from './api'
import { aiErrorMessage } from './aiErrors'
import { briefLookup, normalizeBrief, parseBriefDraft, type BriefDraft, type BriefDraftField, type BriefLookup, type BriefTextField } from './briefModel'
import type { AggregatedTask, BriefInput, FinishPromise, TaskBrief } from './types'
import './styles/task-brief.css'

type DraftState = { busy?: boolean; error?: string }
export interface TaskBriefContextValue {
  lookup: BriefLookup
  /** Open root tasks a brief can depend on, in list order. */
  candidates: { id: string; text: string }[]
  update: (taskId: string, patch: Partial<TaskBrief>) => void
  draft: (taskId: string) => void
  drafts: Record<string, DraftState | undefined>
  /** Fields with unsaved text are skipped by a late draft. */
  setEditing: (taskId: string, field: BriefDraftField, active: boolean) => void
}
export const TaskBriefContext = createContext<TaskBriefContextValue | null>(null)
export const useTaskBrief = () => useContext(TaskBriefContext)

const newInputId = () => crypto.randomUUID()

/** One AI draft per task through the step-suggestion path; it never blocks other task work. */
export function useBriefDrafts({ api, tasks, date, flush, update, apply }: {
  api: ReturnType<typeof createTodoApi>; tasks: AggregatedTask[]; date: string; flush: () => Promise<void>
  update: (taskId: string, patch: Partial<TaskBrief>) => void
  apply: (taskId: string, draft: BriefDraft, date: string, skip: ReadonlySet<BriefDraftField>) => unknown
}): TaskBriefContextValue {
  const [drafts, setDrafts] = useState<Record<string, DraftState | undefined>>({})
  const latest = useRef({ tasks, date, api, flush, apply }); latest.current = { tasks, date, api, flush, apply }
  const editing = useRef(new Map<string, Set<BriefDraftField>>())
  const running = useRef(new Set<string>())
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const setState = (taskId: string, state: DraftState | undefined) => { if (alive.current) setDrafts(previous => ({ ...previous, [taskId]: state })) }
  const draft = useCallback((taskId: string) => {
    if (running.current.has(taskId)) return
    running.current.add(taskId)
    const { api, date: day } = latest.current
    setState(taskId, { busy: true })
    void (async () => {
      try {
        await latest.current.flush()
        const task = latest.current.tasks.find(item => item.id === taskId)
        if (!task) throw Error(ui("The task changed. Refresh before requesting suggestions."))
        const record = await api.taskRecord(task.originalId ?? task.id)
        if ((record.text || record.title) !== task.text) throw Error(ui("The task changed. Refresh before requesting suggestions."))
        const brief = normalizeBrief(task.finish?.brief)
        const meeting = (record.extensions.meeting_context as { title?: unknown } | undefined)?.title
        const result = await api.llmBreakdown({
          taskText: [task.text, typeof meeting === 'string' && meeting && `Meeting: ${meeting}`].filter(Boolean).join('\n'),
          existingSubtasks: task.todaySubtasks.map(step => step.text), suggestFinish: true, suggestBrief: true,
          currentBrief: { outcome: brief?.outcome ?? '', deliverable: brief?.deliverable ?? '', doneWhen: task.finish?.doneWhen ?? '', inputs: (brief?.inputs ?? []).map(input => input.text) },
        }, [suggestionSource(record)])
        const value = parseBriefDraft(result)
        if (!Object.keys(value).length) throw Error(ui("Empty suggestion"))
        latest.current.apply(taskId, value, day, editing.current.get(taskId) ?? new Set())
        setState(taskId, undefined)
      } catch (error) {
        setState(taskId, { error: aiErrorMessage(error) })
      } finally { running.current.delete(taskId) }
    })()
  }, [])
  const setEditing = useCallback((taskId: string, field: BriefDraftField, active: boolean) => {
    const fields = editing.current.get(taskId) ?? new Set<BriefDraftField>()
    if (active) fields.add(field); else fields.delete(field)
    editing.current.set(taskId, fields)
  }, [])
  const lookup = useMemo(() => briefLookup(tasks), [tasks])
  const candidates = useMemo(() => tasks.filter(task => task.status !== 'done' && task.status !== 'stopped')
    .map(task => ({ id: task.originalId ?? task.id, text: task.text.split('\n')[0] || ui("Untitled task") })), [tasks])
  return useMemo(() => ({ lookup, candidates, update, draft, drafts, setEditing }), [lookup, candidates, update, draft, drafts, setEditing])
}

type RowProps = { taskId: string; finish?: FinishPromise; closed: boolean }

/** Heading row of the brief, with the one AI action. */
export function BriefHeader({ taskId, finish, closed }: RowProps) {
  const context = useTaskBrief()
  if (!context) return null
  const brief = normalizeBrief(finish?.brief)
  const state = context.drafts[taskId]
  const missing = !brief?.outcome || !brief?.deliverable || !finish?.doneWhen?.trim() || !brief?.inputs?.length
  if (closed && !brief && !finish?.doneWhen) return null
  return <>
    <div className="finish-brief-head">
      <span className="finish-brief-title">{ui("Brief")}</span>
      {!closed && (missing || state?.busy) && <button type="button" className="finish-brief-draft" aria-disabled={state?.busy || undefined}
        onClick={() => { if (!state?.busy) context.draft(taskId) }}>
        {state?.busy ? ui("Suggesting…") : state?.error ? ui("Retry") : ui("Draft brief")}
      </button>}
    </div>
    {state?.error && !state.busy && <p className="finish-brief-error" role="status">{state.error}</p>}
  </>
}

function useFieldEditor(taskId: string, field: BriefDraftField) {
  const context = useTaskBrief()
  const [editing, setEditingState] = useState(false)
  const [draft, setDraft] = useState('')
  const active = useRef(false)
  const mark = (value: string, on: boolean) => context?.setEditing(taskId, field, on && Boolean(value.trim()))
  useEffect(() => () => context?.setEditing(taskId, field, false), [taskId, field])
  return {
    editing, draft, active,
    begin(value: string) { active.current = true; setDraft(value); setEditingState(true); mark(value, true) },
    change(value: string) { setDraft(value); mark(value, true) },
    end() { active.current = false; setEditingState(false); mark('', false) },
  }
}

const focusLater = (element: () => HTMLElement | null | undefined) => requestAnimationFrame(() => element()?.focus())

/** Outcome and Deliverable: single-click editing, Enter saves, Esc cancels, blur saves. */
export function BriefTextRow({ taskId, finish, closed, field }: RowProps & { field: BriefTextField }) {
  const context = useTaskBrief()
  const editor = useFieldEditor(taskId, field)
  const trigger = useRef<HTMLButtonElement>(null)
  if (!context) return null
  const value = normalizeBrief(finish?.brief)?.[field]
  if (closed && !value) return null
  const label = field === 'outcome' ? ui("Outcome") : ui("Deliverable")
  const save = (restore = false) => {
    if (!editor.active.current) return
    const next = editor.draft.trim()
    editor.end()
    if (next !== (value ?? '')) context.update(taskId, { [field]: next })
    if (restore) focusLater(() => trigger.current)
  }
  const cancel = () => { editor.end(); focusLater(() => trigger.current) }
  return <div className="finish-field finish-brief-field">
    <span className="finish-field-label">{label}</span>
    <div className="finish-field-value">
      {editor.editing ? <div className="outcome-editor" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) save() }}>
        <textarea autoFocus aria-label={label} value={editor.draft} maxLength={500} rows={2}
          onChange={event => editor.change(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); save(true) }
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancel() }
          }} />
        <div className="outcome-editor-tools"><small>{ui("Enter saves · Esc cancels")}</small></div>
      </div> : closed ? <span className="outcome-value">{value}</span>
        : <button ref={trigger} type="button" className={`outcome-value${value ? '' : ' optional'}`} aria-label={value ? ui("Edit {0}", [label]) : undefined}
          onClick={() => editor.begin(value ?? '')}>
          {value || (field === 'outcome' ? ui("Add outcome") : ui("Add a deliverable"))}
        </button>}
    </div>
  </div>
}

/** Needed inputs: a small checklist with add, tick, edit and remove. */
export function BriefInputsRow({ taskId, finish, closed }: RowProps) {
  const context = useTaskBrief()
  const inputs = normalizeBrief(finish?.brief)?.inputs ?? []
  const [editingId, setEditingId] = useState<string | null>(null)
  const [text, setText] = useState('')
  const adding = editingId === '__new__'
  const list = useRef<HTMLUListElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  useEffect(() => { context?.setEditing(taskId, 'inputs', adding && Boolean(text.trim())) }, [adding, text])
  useEffect(() => () => context?.setEditing(taskId, 'inputs', false), [taskId])
  if (!context || (closed && !inputs.length)) return null
  const save = (items: BriefInput[]) => context.update(taskId, { inputs: items })
  const focusItem = (id: string) => focusLater(() => list.current?.querySelector<HTMLElement>(`[data-input-id="${CSS.escape(id)}"] .brief-input-text`))
  const commit = (keepAdding: boolean) => {
    const value = text.trim()
    if (adding) {
      if (value) save([...inputs, { id: newInputId(), text: value, done: false }])
      setText('')
      if (!keepAdding || !value) { setEditingId(null); focusLater(() => addButton.current) }
      return
    }
    const id = editingId
    setEditingId(null)
    if (!id) return
    save(value ? inputs.map(item => item.id === id ? { ...item, text: value } : item) : inputs.filter(item => item.id !== id))
    if (value) focusItem(id); else focusLater(() => addButton.current)
  }
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') { event.preventDefault(); commit(true) }
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation()
      const id = editingId; setEditingId(null); setText('')
      if (id && id !== '__new__') focusItem(id); else focusLater(() => addButton.current)
    }
  }
  const field = (label: string) => <input className="brief-input-edit" autoFocus aria-label={label} value={text} maxLength={300}
    onChange={event => setText(event.target.value)} onKeyDown={keys} onBlur={() => commit(false)} />
  return <div className="finish-field finish-brief-field">
    <span className="finish-field-label">{ui("Inputs")}</span>
    <div className="finish-field-value">
      {inputs.length > 0 && <ul className="brief-inputs" ref={list}>
        {inputs.map(item => <li key={item.id} data-input-id={item.id} className={item.done ? 'done' : undefined}>
          <span className="brief-check"><input type="checkbox" checked={item.done} disabled={closed} aria-label={item.text}
            onChange={() => save(inputs.map(input => input.id === item.id ? { ...input, done: !input.done } : input))} /></span>
          {editingId === item.id ? field(ui("Edit {0}", [item.text])) : closed
            ? <span className="brief-input-text">{item.text}</span>
            : <button type="button" className="brief-input-text" aria-label={ui("Edit {0}", [item.text])} onClick={() => { setText(item.text); setEditingId(item.id) }}>{item.text}</button>}
          {!closed && editingId !== item.id && <button type="button" className="brief-remove" aria-label={ui("Remove {0}", [item.text])}
            onClick={() => { const index = inputs.indexOf(item); save(inputs.filter(input => input.id !== item.id)); const next = inputs[index + 1] ?? inputs[index - 1]; if (next) focusItem(next.id); else focusLater(() => addButton.current) }}>×</button>}
        </li>)}
      </ul>}
      {!closed && (adding ? <div className="brief-input-new"><span className="brief-check" aria-hidden="true"><input type="checkbox" tabIndex={-1} disabled /></span>{field(ui("Add input"))}</div>
        : <button ref={addButton} type="button" className={`outcome-value optional brief-add${inputs.length ? ' after-list' : ''}`} onClick={() => { setText(''); setEditingId('__new__') }}>{ui("Add input")}</button>)}
    </div>
  </div>
}

/** Depends on: chips with their state, and a picker of open tasks. */
export function BriefDependsRow({ taskId, recordId, finish, closed }: RowProps & { recordId: string }) {
  const context = useTaskBrief()
  if (!context) return null
  const ids = normalizeBrief(finish?.brief)?.dependsOn ?? []
  // An unknown id counts as finished and shows nothing.
  const chips = ids.flatMap(id => { const task = context.lookup(id); return task ? [{ id, text: task.text.split('\n')[0] || ui("Untitled task"), done: task.status === 'done' }] : [] })
  const options = closed ? [] : context.candidates.filter(task => task.id !== recordId && !ids.includes(task.id))
  if (!chips.length && !options.length) return null
  const save = (next: string[]) => context.update(taskId, { dependsOn: next })
  return <div className="finish-field finish-brief-field">
    <span className="finish-field-label">{ui("Depends on")}</span>
    <div className="finish-field-value brief-depends">
      {chips.map(chip => <span key={chip.id} className={`brief-chip${chip.done ? ' done' : ''}`} title={chip.done ? `${chip.text} · ${ui("Task completed")}` : chip.text}>
        <span className="brief-chip-mark" aria-hidden="true" />
        <span className="brief-chip-text">{chip.text}</span>
        {!closed && <button type="button" aria-label={ui("Remove {0}", [chip.text])} onClick={() => save(ids.filter(id => id !== chip.id))}>×</button>}
      </span>)}
      {/* The native picker keeps keyboard and screen-reader behaviour; the chip shows only "Add". */}
      {options.length > 0 && <span className="brief-chip-add"><span aria-hidden="true">{ui("Add")}</span>
        <select aria-label={ui("Depends on")} value="" onChange={event => { if (event.target.value) save([...ids, event.target.value]) }}>
          <option value="" disabled>{ui("Depends on")}</option>
          {options.map(task => <option key={task.id} value={task.id}>{task.text}</option>)}
        </select></span>}
    </div>
  </div>
}
