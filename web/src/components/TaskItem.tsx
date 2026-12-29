import { ui, taskStatusLabel, formatLanguage } from '../interfaceLocale'
import { Chevron } from 'react-day-picker'
import { AssignmentEntry } from '../assignmentEntry'
import { SuiteLink } from './SuiteLink'
import { assignmentStates } from '../suiteWorkspace'
import { isRoutineTask } from '../routines'
import { useContext } from 'react'
import { TaskCitation } from './MynitCitation'
import { DeleteAction } from './DeleteAction'
import { DianeAction, dianeStepLines } from './DianeAction'
import { BriefSection } from './TaskBrief'
import { ParagraphInput } from './ParagraphInput'
import { useState, useRef, useEffect, useId, useCallback, type CSSProperties, type PointerEvent, type KeyboardEvent } from 'react'
import { format, subDays } from 'date-fns'
import { TaskFinish } from './TaskFinish'
import { copyRichText } from '../clipboard'
import { splitMermaid } from '../mermaidBlocks'
import { MermaidDiagram } from './MermaidDiagram'
import { checklistHtml, formatChecklist } from '../taskTransfer'
import { effectiveProject } from '../projectPlanning'
import type { GoalItem, Task, DatedTask, FinishPromise } from '../types'
import '../styles/task-interactions.css'

function BreakdownIcon() {
  return (
    <svg className="task-action-icon" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="3" cy="8" r="1.5" />
      <circle cx="13" cy="4" r="1.5" />
      <circle cx="13" cy="12" r="1.5" />
      <path d="M4.5 8h3M7.5 4v8M7.5 4h4M7.5 12h4" />
    </svg>
  )
}

function AddStepIcon() {
  return <svg className="task-action-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
}

function FocusIcon() {
  return (
    <svg className="task-action-icon" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="3.5" />
      <circle cx="8" cy="8" r="1" className="task-action-icon-fill" />
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2" />
    </svg>
  )
}


function CopyIcon() {
  return (
    <svg className="task-action-icon" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 3.5v-1h-8v8h1" />
    </svg>
  )
}

function IndentIcon() {
  return <svg className="task-action-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3v5h9M9 5l3 3-3 3" /></svg>
}

function OutdentIcon() {
  return <svg className="task-action-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 13V8H4M7 5 4 8l3 3" /></svg>
}

function PushIcon() {
  return (
    <svg className="task-action-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8h11M9 4l4 4-4 4" />
    </svg>
  )
}

function DragHandleIcon() {
  return (
    <svg viewBox="0 0 10 14" aria-hidden="true">
      <circle cx="3" cy="3" r="1" />
      <circle cx="7" cy="3" r="1" />
      <circle cx="3" cy="7" r="1" />
      <circle cx="7" cy="7" r="1" />
      <circle cx="3" cy="11" r="1" />
      <circle cx="7" cy="11" r="1" />
    </svg>
  )
}

export interface SortableTaskProps {
  state?: 'dragging' | 'drop-before' | 'drop-after' | 'drop-inside'
  label: string
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void
  onPointerMove: (event: PointerEvent<HTMLButtonElement>) => void
  onPointerUp: (event: PointerEvent<HTMLButtonElement>) => void
  onCancel: () => void
  onMove: (direction: -1 | 1) => void
  /** Make this the last step of the task above. */
  onIndent?: () => void
  /** Move this step up a level, right after its parent. */
  onOutdent?: () => void
  /** The task this row belongs to; drags of carried rows stay inside it. */
  scope?: string
  /** Part of this day's tree, which one drag reorders and re-levels. */
  tree?: boolean
}

interface Props {
  projects?: GoalItem[]
  goalId?: string
  onOpenProject?: (id:string)=>void
  onAssignProject?: (goalId:string,subtaskId?:string)=>void

  finish?: FinishPromise
  onUpdateFinish?: (patch: Partial<FinishPromise>) => void
  onReview?: (decision: 'complete' | 'revise' | 'stop') => void
  /** The stored id; a carried row's id carries its source date. */
  originalId?: string
  id: string
  text: string
  status: Task['status']
  isSubtask?: boolean
  isOtherDate?: boolean
  isFocusSelected?: boolean
  isFocusLocked?: boolean
  sourceDate?: string
  dianeSourceDate?: string
  moveTargetLabel: string
  subtaskMoveTargetLabel?: string
  onToggle: () => void
  onDelete: () => void
  /** Absent where moving to another day is not supported (steps of steps). */
  onPush?: () => void
  onCopyTask?: (text: string, subtasks: Task[], finish?: FinishPromise) => void
  onTextChange: (text: string) => void
  onFocusSelect?: () => void
  onFocusSubtask?: (subtaskId: string, subtaskText: string) => void
  onAddSubtask?: (text: string) => void
  onAIBreakdown?: () => void
  /** Steps already written while a suggestion streams in; added with Undo when it completes. */
  draftSteps?: string[]
  todaySubtasks?: Task[]
  otherSubtasks?: DatedTask[]
  onToggleSubtask?: (subtaskId: string) => void
  onDeleteSubtask?: (subtaskId: string) => void
  onPushSubtask?: (subtaskId: string) => void
  onSubtaskTextChange?: (subtaskId: string, text: string) => void
  sortable?: SortableTaskProps
  getSubtaskSortable?: (subtaskId: string, subtaskText: string, parentText: string) => SortableTaskProps | undefined
  parentText?: string
  selectedFocusId?: string | null
  /** 0 for a task, 1 for its steps, 2 for their steps… */
  depth?: number
  /** Changing this number shows the task's steps (after a move into them). */
  revealSteps?: number
  /** Just added to the open day. */
  fresh?: boolean
}

export function TaskItem({
  projects=[], goalId, onOpenProject, onAssignProject, originalId,
  id, text, status, isSubtask, isOtherDate, sourceDate, dianeSourceDate, moveTargetLabel, subtaskMoveTargetLabel,
  isFocusSelected, isFocusLocked, onToggle, onDelete, onPush, onTextChange,
  onCopyTask, onFocusSelect, onFocusSubtask, onAddSubtask, onAIBreakdown, draftSteps,
  todaySubtasks, otherSubtasks, onToggleSubtask, onDeleteSubtask, onPushSubtask, onSubtaskTextChange,
  sortable, getSubtaskSortable, parentText, selectedFocusId, finish, onUpdateFinish, onReview, depth, revealSteps, fresh,
}: Props) {
  const level = depth ?? (isSubtask ? 1 : 0)
  const assignment = useContext(AssignmentEntry)
  const assignmentId = originalId ?? id
  const assignmentState = assignment?.state?.(assignmentId)
  const assignmentUrl = assignmentState && assignment?.link?.(assignmentId)
  const [selected, setSelected] = useState(false)
  // The ink strike draws only when this row is finished now, not when a finished day opens.
  const lastStatus = useRef(status)
  const [justDone, setJustDone] = useState(false)
  useEffect(() => {
    if (status === lastStatus.current) return
    lastStatus.current = status
    setJustDone(status === 'done')
  }, [status])
  const [dateOpen, setDateOpen] = useState(false)
  const [stepsOpen, setStepsOpen] = useState(false)
  const [pointerDisclosure, setPointerDisclosure] = useState(false)
  const [addingStep, setAddingStep] = useState(false)
  const [breakingDown, setBreakingDown] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(text)
  const [subInput, setSubInput] = useState('')
  const [composingStep, setComposingStep] = useState(false)
  const [fullText, setFullText] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const copyTimer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(copyTimer.current), [])
  // Very long notes show their opening lines with a text toggle.
  const { plain: shownText, diagrams } = splitMermaid(text)
  const longText = shownText.length > 280 || shownText.split('\n').length > 6
  const groupRef = useRef<HTMLDivElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLSpanElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const stepInputRef = useRef<HTMLTextAreaElement>(null)
  const titleEditActive = useRef(false)
  const pointerActive = useRef(false)
  const afterPointer = useRef<Array<() => void>>([])
  const stepsId = useId()
  const closed = status === 'done' || status === 'stopped'
  const steps = todaySubtasks ?? []
  // The brief keeps the same update function while rows redraw during a drag.
  const updateFinish = useRef(onUpdateFinish); updateFinish.current = onUpdateFinish
  const saveBrief = useCallback((patch: Partial<FinishPromise>) => updateFinish.current?.(patch), [])
  const history = otherSubtasks ?? []
  const doneSteps = steps.filter(step => step.status === 'done').length
  const nextStep = steps.find(step => step.status !== 'done' && step.status !== 'stopped')

  // Blurring a selected row must not move the button under an in-progress click.
  // Save values immediately; postpone only the layout change until that click lands.
  const settleLayout = (update: () => void) => {
    if (pointerActive.current) afterPointer.current.push(update)
    else update()
  }
  useEffect(() => {
    let releaseTimer: ReturnType<typeof setTimeout> | undefined
    const finishPointer = () => {
      clearTimeout(releaseTimer)
      pointerActive.current = false
      const pending = afterPointer.current
      afterPointer.current = []
      pending.forEach(update => update())
    }
    const startPointer = (event: globalThis.PointerEvent) => {
      if (event.button === 0) pointerActive.current = true
    }
    const releasePointer = () => { releaseTimer = setTimeout(finishPointer, 0) }
    const dismiss = (event: MouseEvent) => {
      finishPointer()
      const target = event.target as HTMLElement | null
      const path = event.composedPath()
      // A clicked control can unmount after its action (for example Use suggestion).
      // Its original event path still identifies the row that received the click.
      const belongsTo = (element: HTMLElement | null) => Boolean(element && (path.includes(element) || element.contains(target)))
      // Shiprite details render in a portal; their controls still belong to this task.
      if (target?.closest('.diane-details') || path.some(node => node instanceof Element && node.matches('.diane-details'))) return
      if (!belongsTo(groupRef.current)) {
        setSelected(false); setDateOpen(false); setAddingStep(false)
      }
    }
    document.addEventListener('pointerdown', startPointer, true)
    document.addEventListener('pointerup', releasePointer)
    document.addEventListener('pointercancel', finishPointer)
    document.addEventListener('click', dismiss)
    return () => {
      clearTimeout(releaseTimer)
      document.removeEventListener('pointerdown', startPointer, true)
      document.removeEventListener('pointerup', releasePointer)
      document.removeEventListener('pointercancel', finishPointer)
      document.removeEventListener('click', dismiss)
    }
  }, [])
  useEffect(() => { if (editing) inputRef.current?.focus() }, [editing])
  useEffect(() => { if (addingStep) stepInputRef.current?.focus() }, [addingStep])
  useEffect(() => { if (revealSteps) { setPointerDisclosure(false); setStepsOpen(true) } }, [revealSteps])

  const returnToTitle = () => requestAnimationFrame(() => titleRef.current?.focus())
  const commitEdit = (restoreFocus = false) => {
    if (!titleEditActive.current) return
    titleEditActive.current = false
    settleLayout(() => setEditing(false))
    const trimmed = editText.trim()
    if (trimmed && trimmed !== text) onTextChange(trimmed)
    else setEditText(text)
    if (restoreFocus) returnToTitle()
  }
  const cancelEdit = () => {
    titleEditActive.current = false
    setEditing(false); setEditText(text); returnToTitle()
  }
  const beginEditing = () => {
    if (isOtherDate) return
    setDateOpen(false)
    titleEditActive.current = true
    setEditing(true); setEditText(text)
  }
  const handleTaskTextKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault(); beginEditing()
  }
  const showSteps = () => { setPointerDisclosure(false); setStepsOpen(true) }
  const openStepEntry = () => {
    showSteps(); setAddingStep(true)
    requestAnimationFrame(() => stepInputRef.current?.focus())
  }
  const handleSubAdd = () => {
    const trimmed = subInput.trim()
    if (!trimmed || composingStep || !onAddSubtask) return
    onAddSubtask(trimmed)
    setSubInput('')
    showSteps()
    stepInputRef.current?.focus({preventScroll: true})
  }
  const copyChecklist = async () => {
    const tree = [{ text, status, subtasks: steps }]
    clearTimeout(copyTimer.current)
    try { await copyRichText(formatChecklist(tree), checklistHtml(tree)); setCopyStatus(ui("Copied")) }
    catch { setCopyStatus(ui("Clipboard access was unavailable. Try again with the app active.")) }
    copyTimer.current = setTimeout(() => setCopyStatus(''), 2000)
  }
  const breakdown = async () => {
    if (!onAIBreakdown || breakingDown || closed) return
    setBreakingDown(true); showSteps()
    try { await onAIBreakdown() }
    finally { setBreakingDown(false) }
  }
  const dateLabel = sourceDate
    ? (isOtherDate ? new Intl.DateTimeFormat(formatLanguage(), {month:'short',day:'numeric'}).format(new Date(sourceDate + 'T00:00:00'))
      : sourceDate === format(subDays(new Date(), 1), 'yyyy-MM-dd') ? ui("From yesterday")
      : ui("From {0}", [new Intl.DateTimeFormat(formatLanguage(), {year:'numeric',month:'short',day:'numeric'}).format(new Date(sourceDate + 'T00:00:00'))]))
    : undefined
  const statusLabel = status === 'done' ? ui("Task completed") : status === 'stopped' ? ui("Stopped")
    : finish?.reviewReady ? '' : status === 'partial' ? ui("In progress") : status === 'question' ? ui("Needs a decision") : ''
  const cls = [
    'task-item', isSubtask ? 'subtask' : 'main-task', isOtherDate ? 'other-date' : '',
    isFocusSelected ? 'selected-for-focus' : '', selected ? 'task-selected' : '', sortable ? 'has-handle' : '', sortable?.state ?? '',
  ].filter(Boolean).join(' ')
  const handleReorderKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape') { event.stopPropagation(); sortable?.onCancel(); return }
    if (event.altKey && event.key === 'ArrowRight' && sortable?.onIndent) { event.preventDefault(); sortable.onIndent(); return }
    if (event.altKey && event.key === 'ArrowLeft' && sortable?.onOutdent) { event.preventDefault(); sortable.onOutdent(); return }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault(); sortable?.onMove(event.key === 'ArrowUp' ? -1 : 1)
  }

  return <div className={`task-entry${selected ? ' task-entry-selected' : ''}${isSubtask ? ' task-entry-step' : ''}${fresh ? ' fresh-ink' : ''}`}
    ref={groupRef} onBlur={event => {
      const target = event.relatedTarget as HTMLElement | null
      if (target?.closest('.diane-details')) return
      if (target && !event.currentTarget.contains(target)) {
        settleLayout(() => { setSelected(false); setDateOpen(false); setAddingStep(false) })
      }
    }}>
    <div ref={rowRef} onClick={() => setSelected(true)} onFocusCapture={() => settleLayout(() => setSelected(true))}
      className={cls} data-task-id={id} data-reorder-id={sortable ? id : undefined} data-reorder-scope={sortable?.scope}
      data-tree-depth={sortable?.tree ? level : undefined} style={isSubtask ? { '--step-depth': level } as CSSProperties : undefined}>
      {sortable && <button type="button" className="task-drag-handle"
        onPointerDown={sortable.onPointerDown} onPointerMove={sortable.onPointerMove} onPointerUp={sortable.onPointerUp}
        onPointerCancel={sortable.onCancel} onLostPointerCapture={sortable.onCancel} onDragStart={event => event.preventDefault()}
        onKeyDown={handleReorderKeyDown} title={sortable.tree ? ui("Drag up or down to reorder, right or left to change the level. Arrow Up or Down reorders; Alt+Arrow Right or Left changes the level.") : ui("Drag to reorder. Use Arrow Up or Arrow Down from this handle.")} aria-label={sortable.label}>
        <DragHandleIcon />
      </button>}
      <button type="button" className={`task-checkbox ${status === 'done' ? 'done' : ''}${justDone ? ' just-done' : ''} ${status === 'partial' ? 'partial' : ''} ${status === 'stopped' ? 'stopped' : ''}`}
        onClick={onToggle} disabled={isOtherDate}
        title={isOtherDate ? ui("Historical step · read only") : closed ? ui("Reopen task") : finish?.doneWhen ? ui("Review outcome") : ui("Complete task")}
        aria-label={ui("{0}. Status {1}. Change status", [text, taskStatusLabel(status)])} />
      <div className={`task-content-flow${isOtherDate ? '' : ' editable'}${editing ? ' editing' : ''}`}>
        <div className="task-title-line">
          {editing ? <ParagraphInput ref={inputRef} aria-label={ui("Edit title: {0}", [text])} className="task-text-input task-inline-edit"
            value={editText} onChange={event => setEditText(event.target.value)} onBlur={() => commitEdit()}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); commitEdit(true) }
              if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancelEdit() }
            }} /> : <span ref={titleRef} className={`task-text ${status === 'done' ? 'done' : ''}${justDone ? ' just-done' : ''}${longText && !fullText ? ' clamped' : ''}`}
              role={isOtherDate ? undefined : 'button'} tabIndex={isOtherDate ? undefined : 0}
              onClick={() => setSelected(true)} onDoubleClick={beginEditing} onKeyDown={isOtherDate ? undefined : handleTaskTextKeyDown}
              title={isOtherDate ? undefined : ui("Select task. Double-click or press Enter to edit title.")}>{shownText || ui("Diagram")}</span>}
          {editing && <button type="button" className="task-text-action" onClick={() => commitEdit(true)}>{ui("Save")}</button>}
        </div>
        {!editing && diagrams.map((source, index) => <MermaidDiagram key={index + ':' + source} source={source} />)}
        {longText && !editing && <button type="button" className="task-text-toggle" aria-expanded={fullText}
          onClick={event => { event.stopPropagation(); setFullText(value => !value) }}>{fullText ? ui("Show less") : ui("Show more")}</button>}
        <TaskCitation id={id} selected={selected}/>
        {(statusLabel || dateLabel) && <div className="task-state-line">
          {statusLabel && <span className={`task-state-label state-${status}`}>{statusLabel}</span>}
          {dateLabel && <span className="task-source-label">{dateLabel}</span>}
        </div>}
        {!isSubtask && !isOtherDate && onUpdateFinish && onReview && <TaskFinish taskText={text} finish={finish}
          selected={selected && !editing} dateOpen={dateOpen} setDateOpen={setDateOpen} status={status} onUpdate={onUpdateFinish} onReview={onReview} settleLayout={settleLayout}>
          {selected && !editing && <BriefSection rowId={id} storedId={originalId ?? id} text={text} sourceDate={dianeSourceDate ?? sourceDate} parent={parentText ?? ''}
            steps={steps} finish={finish} closed={closed} onUpdate={saveBrief} />}
        </TaskFinish>}
        {!isOtherDate && projects.length>0 && (goalId || selected) && (selected && !editing && onAssignProject
          // The menu sits on the same label and value columns as Done when, Due and the brief.
          ? <div className="task-project finish-field"><span className="finish-field-label" aria-hidden="true">{ui("Project")}</span>
            <div className="finish-field-value"><select aria-label={ui("Project for {0}", [text])} value={goalId??''} onChange={event=>onAssignProject(event.target.value)}>
              <option value="" disabled={Boolean(goalId)}>{ui("No project")}</option>{projects.filter(project=>!project.done||project.id===goalId).map(project=><option key={project.id} value={project.id}>{project.text.split('\n')[0]}</option>)}
            </select></div></div>
          : goalId && <div className="task-project"><button onClick={()=>onOpenProject?.(goalId)} title={ui("Open project")}>{projects.find(project=>project.id===goalId)?.text.split('\n')[0]??ui("Project")}</button></div>)}
        {!isOtherDate && assignmentState && (assignmentUrl
          ? <SuiteLink destination="shiprite" href={assignmentUrl} className={`task-assignment assignment-${assignmentState}`}
              title={assignmentState === 'review' ? ui("Review Shiprite result") : ui("Follow up")}>
              {ui("Shiprite · {0}", [ui(assignmentStates[assignmentState])])}
            </SuiteLink>
          : <button type="button" className={`task-assignment assignment-${assignmentState}`} title={ui("Check status")}
              onClick={() => assignment?.open(assignmentId,dianeSourceDate ?? sourceDate)}>{ui("Shiprite · {0}", [ui(assignmentStates[assignmentState])])}</button>)}
        {!isSubtask && steps.length > 0 && <div className="task-steps-summary">
          <button type="button" className="task-steps-toggle" aria-expanded={stepsOpen} aria-controls={stepsId}
            aria-label={stepsOpen ? ui("Hide steps for {0}. {1} of {2} done", [text, doneSteps, steps.length]) : ui("Show steps for {0}. {1} of {2} done", [text, doneSteps, steps.length])}
            data-pointer-disclosure={pointerDisclosure || undefined}
            onClick={event => { setPointerDisclosure(event.detail > 0); setStepsOpen(value => !value) }}>
            <span className="step-disclosure-icon" aria-hidden="true"><Chevron orientation="right" size={14}/></span>
            {ui("{0}/{1} steps done", [doneSteps, steps.length])}
          </button>
          {!stepsOpen && nextStep && <p className="task-next-step"><span>{ui("Next")}</span> {nextStep.text}</p>}
        </div>}
        {(selected && !isOtherDate) && !editing && <div className="task-primary-actions">
          {!isOtherDate && assignment && <button type="button" className="task-text-action" onClick={() => assignment.open(id,dianeSourceDate ?? sourceDate)}>{ui("Assign in Shiprite")}</button>}
          <DianeAction id={id} text={text} sourceDate={dianeSourceDate??sourceDate} parent={parentText} steps={dianeStepLines(steps)} finish={finish} briefed={!isSubtask} />
          {!isOtherDate && !closed && onFocusSelect && <button type="button" className={`task-text-action task-icon-action task-focus-action${isFocusSelected ? ' active' : ''}`}
            onClick={event => { event.currentTarget.focus(); onFocusSelect() }} disabled={Boolean(isFocusLocked && !isFocusSelected)}
            title={isFocusLocked && !isFocusSelected ? ui("A focus session is already active") : ui("Focus")}
            aria-label={isFocusSelected ? ui("Focused task: {0}", [text]) : ui("Focus on {0}", [text])}><FocusIcon /></button>}
          {!isSubtask && !isOtherDate && !closed && onAddSubtask && <button type="button" className="task-text-action task-icon-action" title={ui("Add step")} aria-label={ui("Add step")} onClick={openStepEntry}><AddStepIcon /></button>}
          {!isSubtask && !isOtherDate && !closed && onAIBreakdown && <button type="button" className="task-text-action task-icon-action task-ai-action" title={breakingDown ? ui("Preparing suggested steps…") : ui("Suggest steps with AI")} disabled={breakingDown}
            onClick={() => void breakdown()} aria-label={ui("Break {0} into steps with AI", [text])}><BreakdownIcon /></button>}
          {sortable?.onIndent && <button type="button" className="task-text-action task-icon-action" title={level ? ui("Make a step of the step above") : ui("Make a step of the task above")} aria-label={level ? ui("Make {0} a step of the step above", [text]) : ui("Make {0} a step of the task above", [text])} onClick={sortable.onIndent}><IndentIcon /></button>}
          {sortable?.onOutdent && <button type="button" className="task-text-action task-icon-action" title={level > 1 ? ui("Move up a level") : ui("Move out to a task")} aria-label={level > 1 ? ui("Move {0} up a level", [text]) : ui("Move {0} out to a task", [text])} onClick={sortable.onOutdent}><OutdentIcon /></button>}
          <button type="button" className="task-text-action task-icon-action" title={ui("Copy as checklist")} aria-label={ui("Copy {0} as checklist", [text])} onClick={() => void copyChecklist()}><CopyIcon /></button>
          {!isOtherDate && onPush && <button type="button" className="task-text-action task-icon-action" title={ui("Move to {0} · due date stays unchanged", [moveTargetLabel])}
            onClick={() => { onPush() }} aria-label={ui("Move {0} to {1}", [text, moveTargetLabel])}><PushIcon /></button>}
          {!isOtherDate && <DeleteAction label={isRoutineTask(id, format(new Date(), 'yyyy-MM-dd')) && !isSubtask ? ui("Skip {0} today", [text]) : ui("Delete {0}", [text])} onClick={onDelete} />}
        </div>}
        {breakingDown && <span className="task-inline-status" role="status">{ui("Preparing suggested steps…")}</span>}
        {breakingDown && !!draftSteps?.length && <ul className="task-draft-steps" aria-live="polite">
          {draftSteps.map((step, index) => <li key={index}>{step}</li>)}
        </ul>}
        {copyStatus && <span className="task-inline-status" role="status">{copyStatus}</span>}
      </div>
    </div>
    {(isSubtask ? steps.length > 0 : stepsOpen) && <div id={isSubtask ? undefined : stepsId} className="task-steps-body">
      {/* Every level shows its own steps beneath it; only the task's steps fold. */}
      {steps.map(sub => isOtherDate
        ? <TaskItem key={sub.id} id={sub.id} text={sub.text} status={sub.status} isSubtask isOtherDate depth={level + 1}
          sourceDate={sourceDate} moveTargetLabel={moveTargetLabel} todaySubtasks={sub.subtasks}
          onToggle={() => {}} onDelete={() => {}} onTextChange={() => {}} parentText={text} />
        : <TaskItem projects={projects} goalId={effectiveProject(sub,projects,goalId)} onOpenProject={onOpenProject}
          onAssignProject={onAssignProject ? (value, deeper) => onAssignProject(value, deeper ?? sub.id) : undefined} key={sub.id} id={sub.id}
          dianeSourceDate={dianeSourceDate ?? sourceDate} text={sub.text} status={sub.status} isSubtask depth={level + 1}
          moveTargetLabel={subtaskMoveTargetLabel ?? moveTargetLabel} subtaskMoveTargetLabel={subtaskMoveTargetLabel ?? moveTargetLabel}
          onToggle={() => onToggleSubtask?.(sub.id)} onDelete={() => onDeleteSubtask?.(sub.id)}
          onPush={level === 0 && onPushSubtask ? () => onPushSubtask(sub.id) : undefined} onCopyTask={onCopyTask}
          onTextChange={value => onSubtaskTextChange?.(sub.id, value)} parentText={text} selectedFocusId={selectedFocusId}
          isFocusSelected={selectedFocusId === sub.id} isFocusLocked={isFocusLocked}
          onFocusSelect={() => onFocusSubtask?.(sub.id, sub.text)} onFocusSubtask={onFocusSubtask}
          todaySubtasks={sub.subtasks} onToggleSubtask={onToggleSubtask} onDeleteSubtask={onDeleteSubtask}
          onPushSubtask={onPushSubtask} onSubtaskTextChange={onSubtaskTextChange}
          sortable={getSubtaskSortable?.(sub.id, sub.text, text)} getSubtaskSortable={getSubtaskSortable} />)}
    </div>}
    {!isSubtask && history.length > 0 && <details className="task-earlier-steps">
      <summary>{ui("Earlier steps ({0})", [history.length])}</summary>
      {history.map(sub => <TaskItem key={`${sub.sourceDate}-${sub.id}`} id={sub.id} text={sub.text} status={sub.status}
        isSubtask isOtherDate sourceDate={sub.sourceDate} moveTargetLabel={moveTargetLabel} todaySubtasks={sub.subtasks}
        onToggle={() => {}} onDelete={() => {}} onTextChange={() => {}} parentText={text} />)}
    </details>}
    {!isSubtask && !isOtherDate && !closed && onAddSubtask && (selected || addingStep || subInput) && <div className="task-step-composer">
      <ParagraphInput ref={stepInputRef} className="task-text-input task-step-add-input" placeholder={ui("Add a step…")} aria-label={ui("New step for {0}", [text])}
        value={subInput} onChange={event => setSubInput(event.target.value)}
        onCompositionStart={() => setComposingStep(true)} onCompositionEnd={() => setComposingStep(false)}
        onBlur={() => setComposingStep(false)}
        onFocus={() => { setSelected(true); setAddingStep(true) }}
        onKeyDown={event => {
          if (composingStep || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); handleSubAdd() }
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setSubInput(''); setAddingStep(false); returnToTitle() }
        }} />
      {subInput.trim() && <button type="button" className="task-text-action" onClick={handleSubAdd} disabled={composingStep} aria-label={ui("Add step")}>{ui("Add")}</button>}
    </div>}
  </div>
}
