import { ui, taskStatusLabel } from '../interfaceLocale'
import { Chevron } from 'react-day-picker'
import { memo, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { AssignmentEntry } from '../assignmentEntry'
import { BriefContext, useDependencyResolver } from '../briefContext'
import { briefReadiness, readBrief, shortTaskText, storedTaskId, type DraftField } from '../taskBrief'
import { dianeStepLines, useDianeDestination } from './DianeAction'
import { ParagraphInput } from './ParagraphInput'
import type { BriefInput, FinishPromise, Task, TaskBrief } from '../types'
import '../styles/task-brief.css'

const openKey = 'dockit-brief-open-v1'
const readOpen = () => { try { return localStorage.getItem(openKey) === 'true' } catch { return false } }
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const ease = 'cubic-bezier(.23, 1, .32, 1)'
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

interface Props {
  rowId: string
  storedId: string
  text: string
  sourceDate?: string
  parent: string
  steps: Task[]
  finish?: FinishPromise
  closed: boolean
  onUpdate: (patch: Partial<FinishPromise>) => void
}

/** Outcome, deliverable, inputs and dependencies of the selected task, with its first missing item. */
export const BriefSection = memo(function BriefSection({ rowId, storedId, text, sourceDate, parent, steps, finish, closed, onUpdate }: Props) {
  const context = useContext(BriefContext)
  const resolve = useDependencyResolver()
  const stepLines = useMemo(() => dianeStepLines(steps), [steps])
  const local = useDianeDestination(rowId, text, sourceDate, parent, stepLines)
  const hosted = useContext(AssignmentEntry)?.workspace
  const brief = readBrief(finish)
  const filled = Boolean(brief.outcome || brief.deliverable || brief.inputs.length || brief.dependsOn.length)
  // Advisory: only a task with a brief gets a ready line.
  const readiness = filled ? briefReadiness(finish, Boolean(local || hosted), resolve) : null
  const [open, setOpen] = useState(readOpen)
  const root = useRef<HTMLDivElement>(null)
  const bodyId = useId()
  const state = context?.drafts[rowId]
  const toggle = (value = !open) => {
    setOpen(value)
    try { localStorage.setItem(openKey, String(value)) } catch { /* The choice lasts for this session. */ }
  }
  // A draft that lands opens the brief so the filled fields are in view.
  const drafted = state?.drafted
  const seenDraft = useRef(drafted)
  useEffect(() => { if (drafted && drafted !== seenDraft.current) { seenDraft.current = drafted; setOpen(true) } }, [drafted])

  const raw: TaskBrief = record(finish?.brief) ? finish!.brief : {}
  const save = (next: TaskBrief) => onUpdate({ brief: { ...raw, ...next } })
  const empty = !brief.outcome || !brief.deliverable || !finish?.doneWhen?.trim() || !brief.inputs.length
  if (!context?.enabled || (closed && !filled)) return null
  const busy = () => new Set([...(root.current?.closest('.task-finish')?.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('[data-draft-field]') ?? [])]
    .filter(field => field.value.trim()).map(field => field.dataset.draftField as DraftField))

  return <div className="task-brief" ref={root}>
    <div className="finish-field brief-head">
      <button type="button" className="finish-field-label brief-toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => toggle()}>
        {ui("Brief")}<span className="brief-chevron" aria-hidden="true"><Chevron orientation="right" size={10}/></span>
      </button>
      <div className="finish-field-value brief-status">
        {!closed && readiness && <span className="brief-ready-line" aria-live="polite">{readiness.label}</span>}
        {!closed && empty && context && <button type="button" className="brief-draft" aria-disabled={state?.drafting || undefined}
          onClick={() => { if (!state?.drafting) context.draft(rowId, busy) }}>{state?.drafting ? ui("Suggesting…") : ui("Draft brief")}</button>}
      </div>
    </div>
    {state?.error && !state.drafting && <div className="finish-field"><span aria-hidden="true" /><span className="task-inline-status brief-error" role="status">{state.error}</span></div>}
    <div id={bodyId} className="brief-body" data-open={open}>
      <div className="brief-body-inner">
        <BriefText field="outcome" label={ui("Outcome")} value={brief.outcome} closed={closed} onSave={value => save({ outcome: value })} />
        <BriefText field="deliverable" label={ui("Deliverable")} value={brief.deliverable} closed={closed} onSave={value => save({ deliverable: value })} />
        <BriefInputs inputs={brief.inputs} closed={closed} onSave={inputs => save({ inputs })} />
        <BriefDepends storedId={storedId} dependsOn={brief.dependsOn} closed={closed} onSave={dependsOn => save({ dependsOn })} />
      </div>
    </div>
  </div>
})

function BriefText({ field, label, value, closed, onSave }: { field: DraftField; label: string; value?: string; closed: boolean; onSave: (value: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const active = useRef(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const labelId = useId(), valueId = useId()
  const start = () => { active.current = true; setDraft(value ?? ''); setEditing(true) }
  const finish = (save: boolean, refocus = false) => {
    if (!active.current) return
    active.current = false
    if (save && draft.trim() !== (value ?? '')) onSave(draft)
    setEditing(false)
    if (refocus) requestAnimationFrame(() => trigger.current?.focus())
  }
  return <div className="finish-field">
    <span className="finish-field-label" id={labelId}>{label}</span>
    <div className="finish-field-value">
      {editing ? <ParagraphInput autoFocus className="brief-editor" aria-labelledby={labelId} data-draft-field={field} value={draft} maxLength={500}
        onChange={event => setDraft(event.target.value)} onBlur={() => finish(true)}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); finish(true, true) }
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false, true) }
        }} />
        : closed ? <span className="outcome-value">{value}</span>
        : <button ref={trigger} id={valueId} type="button" className={`outcome-value${value ? '' : ' optional'}`} aria-labelledby={`${labelId} ${valueId}`} onClick={start}>
          {value || ui("Add")}
        </button>}
    </div>
  </div>
}

/** Animates a row in when it is added after the list first appeared. */
function useEnter(enter: boolean) {
  const ref = useRef<HTMLLIElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!enter || !element || reducedMotion() || !element.animate) return
    element.style.overflow = 'hidden'
    const animation = element.animate([{ height: '0px', opacity: 0 }, { height: `${element.offsetHeight}px`, opacity: 1 }], { duration: 180, easing: ease })
    const settle = () => { element.style.overflow = '' }
    animation.finished.then(settle, settle)
  }, [])
  return ref
}

/** Collapses a row, then commits its removal; reduced motion removes it at once. */
function leave(element: HTMLElement | null, commit: () => void) {
  if (!element || reducedMotion() || !element.animate) { commit(); return }
  element.style.pointerEvents = 'none'
  element.style.overflow = 'hidden'
  const animation = element.animate([{ height: `${element.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 140, easing: ease, fill: 'forwards' })
  animation.finished.then(commit, commit)
}

function BriefInputs({ inputs, closed, onSave }: { inputs: BriefInput[]; closed: boolean; onSave: (inputs: BriefInput[]) => void }) {
  const labelId = useId()
  const [adding, setAdding] = useState(false)
  const [entry, setEntry] = useState('')
  const [composing, setComposing] = useState(false)
  const entryRef = useRef<HTMLInputElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  // Rows present when the list first appears do not animate; later additions do.
  const known = useRef(new Set(inputs.map(item => item.id)))
  useEffect(() => { inputs.forEach(item => known.current.add(item.id)) })
  const latest = useRef(inputs); latest.current = inputs
  const add = () => {
    const value = entry.trim()
    if (!value || composing) return
    onSave([...latest.current, { id: 'in_' + crypto.randomUUID().slice(0, 12), text: value, done: false }])
    setEntry('')
  }
  const remove = (id: string, element: HTMLElement | null) => {
    const index = latest.current.findIndex(item => item.id === id)
    const focusAfter = () => requestAnimationFrame(() => {
      const rows = listRef.current?.querySelectorAll<HTMLButtonElement>('.brief-input-text')
      ;(rows?.[Math.min(index, (rows?.length ?? 1) - 1)] ?? addRef.current)?.focus()
    })
    leave(element, () => { onSave(latest.current.filter(item => item.id !== id)); focusAfter() })
  }
  if (closed && !inputs.length) return null
  return <div className="finish-field brief-inputs">
    <span className="finish-field-label" id={labelId}>{ui("Inputs")}</span>
    <div className="finish-field-value">
      {inputs.length > 0 && <ul className="brief-input-list" ref={listRef} aria-labelledby={labelId}>
        {inputs.map(item => <BriefInputRow key={item.id} item={item} enter={!known.current.has(item.id)} closed={closed}
          onChange={next => onSave(latest.current.map(row => row.id === item.id ? next : row))} onRemove={element => remove(item.id, element)} />)}
      </ul>}
      {!closed && (adding ? <input ref={entryRef} autoFocus className="brief-entry" aria-label={ui("Add input")} data-draft-field="inputs" value={entry} maxLength={300}
          onChange={event => setEntry(event.target.value)}
          onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
          onBlur={() => { setComposing(false); if (entry.trim()) add(); setAdding(false) }}
          onKeyDown={event => {
            if (composing || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
            if (event.key === 'Enter') { event.preventDefault(); add() }
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setEntry(''); setAdding(false); requestAnimationFrame(() => addRef.current?.focus()) }
          }} />
        : <button ref={addRef} type="button" className="brief-add" onClick={() => setAdding(true)}>{ui("Add input")}</button>)}
    </div>
  </div>
}

function BriefInputRow({ item, enter, closed, onChange, onRemove }: { item: BriefInput; enter: boolean; closed: boolean; onChange: (item: BriefInput) => void; onRemove: (element: HTMLElement | null) => void }) {
  const ref = useEnter(enter)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const active = useRef(false)
  const textRef = useRef<HTMLButtonElement>(null)
  const commit = (save: boolean, refocus = false) => {
    if (!active.current) return
    active.current = false
    if (save && draft.trim() && draft.trim() !== item.text) onChange({ ...item, text: draft.trim() })
    setEditing(false)
    if (refocus) requestAnimationFrame(() => textRef.current?.focus())
  }
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') { event.preventDefault(); commit(true, true) }
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); commit(false, true) }
  }
  return <li ref={ref} className={`brief-input${item.done ? ' done' : ''}`}>
    <div className="brief-input-row">
      <button type="button" role="checkbox" aria-checked={item.done} className="brief-check" disabled={closed} aria-label={item.text}
        onClick={() => onChange({ ...item, done: !item.done })}>{'\u200b'}</button>
      {editing ? <input autoFocus className="brief-entry" aria-label={item.text} value={draft} maxLength={300}
          onChange={event => setDraft(event.target.value)} onBlur={() => commit(true)} onKeyDown={keys} />
        : <button ref={textRef} type="button" className="brief-input-text" disabled={closed}
          onClick={() => { active.current = true; setDraft(item.text); setEditing(true) }}>{item.text}</button>}
      {!closed && !editing && <button type="button" className="brief-remove" aria-label={ui("Remove {0}", [item.text])} title={ui("Remove")}
        onClick={() => onRemove(ref.current)}>×</button>}
    </div>
  </li>
}

function BriefDepends({ storedId, dependsOn, closed, onSave }: { storedId: string; dependsOn: string[]; closed: boolean; onSave: (ids: string[]) => void }) {
  const tasks = useContext(BriefContext)?.tasks ?? []
  const resolve = useDependencyResolver()
  const labelId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  // An id that no longer resolves counts as finished and shows nothing.
  const shown = dependsOn.map(id => ({ id, task: resolve(id) })).filter(row => row.task)
  const chosen = new Set(dependsOn)
  const options = tasks.filter(task => !chosen.has(storedTaskId(task)) && storedTaskId(task) !== storedId && task.status !== 'done' && task.status !== 'stopped')
  const known = useRef(new Set(dependsOn))
  useEffect(() => { dependsOn.forEach(id => known.current.add(id)) })
  if (closed && !shown.length) return null
  return <div className="finish-field brief-depends">
    <span className="finish-field-label" id={labelId}>{ui("Depends on")}</span>
    <div className="finish-field-value">
      <ul className="brief-chips" ref={listRef} aria-labelledby={labelId}>
        {shown.map(({ id, task }) => <BriefChip key={id} text={task!.text} status={task!.status} enter={!known.current.has(id)} closed={closed}
          onRemove={() => {
            onSave(dependsOn.filter(value => value !== id))
            requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>('.brief-chip button, select')?.focus())
          }} />)}
        {/* The pill sizes to its words; the native list opens from the select laid over it. */}
        {!closed && options.length > 0 && <li className="brief-pick">
          <span aria-hidden="true">{ui("Choose task")}</span>
          <select aria-labelledby={labelId} value="" onChange={event => { if (event.target.value) onSave([...dependsOn, event.target.value]) }}>
            <option value="">{ui("Choose task")}</option>
            {options.map(task => <option key={task.id} value={storedTaskId(task)}>{shortTaskText(task.text)}</option>)}
          </select>
        </li>}
      </ul>
    </div>
  </div>
}

function BriefChip({ text, status, enter, closed, onRemove }: { text: string; status: Task['status']; enter: boolean; closed: boolean; onRemove: () => void }) {
  const ref = useRef<HTMLLIElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!enter || !element || reducedMotion() || !element.animate) return
    element.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: ease })
  }, [])
  const exit = () => {
    const element = ref.current
    if (!element || reducedMotion() || !element.animate) { onRemove(); return }
    element.style.pointerEvents = 'none'
    element.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.92)' }], { duration: 120, easing: ease, fill: 'forwards' })
      .finished.then(onRemove, onRemove)
  }
  return <li ref={ref} className="brief-chip" data-state={status} title={taskStatusLabel(status)}>
    <span className="brief-chip-dot" aria-hidden="true" />
    <span className="brief-chip-text">{shortTaskText(text)}</span>
    <span className="brief-sr">{taskStatusLabel(status)}</span>
    {!closed && <button type="button" aria-label={ui("Remove {0}", [shortTaskText(text)])} title={ui("Remove")} onClick={exit}>×</button>}
  </li>
}
