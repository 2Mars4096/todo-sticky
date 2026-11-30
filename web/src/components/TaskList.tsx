import { ui } from '../interfaceLocale'
import { Fragment, useEffect, useRef, useState, type PointerEvent } from 'react'
import { effectiveProject } from '../projectPlanning'
import type { GoalItem, AggregatedTask, Task, FinishPromise } from '../types'
import type { ReorderPosition } from '../hooks/useTasks'
import { TaskItem } from './TaskItem'
import { AddTask } from './AddTask'
import { canMoveOut, canNestUnder, previousDayTask, type NestSource } from '../taskNesting'

type DraggedItem =
  | { kind: 'task'; id: string }
  | { kind: 'subtask'; id: string; parentId: string }

type DropTarget = (DraggedItem & { position: ReorderPosition }) | { kind: 'today'; id?: string; position: ReorderPosition }
  // Drop onto the middle of a task to make the dragged item its last step,
  // or drag a step out beside another task to move it up a level.
  | { kind: 'nest'; id: string; position: 'inside' } | { kind: 'out'; id: string; position: ReorderPosition }

interface Props {
  projects?: GoalItem[]
  onOpenProject?: (id:string)=>void
  onAssignProject?: (taskId:string,goalId:string,subtaskId?:string)=>void

  tasks: AggregatedTask[]
  loading?: boolean
  rolloverError?: boolean
  rolloverLoading?: boolean
  loadError?: 'cloud-only' | 'failed' | null
  selectedTaskId?: string | null
  focusLocked?: boolean
  isCurrentDay: boolean
  moveTargetLabel: string
  onUpdateFinish?: (taskId: string, patch: Partial<FinishPromise>) => void
  onReview?: (taskId: string, decision: 'complete' | 'revise' | 'stop') => void
  onToggle: (taskId: string, subtaskId?: string) => void
  onDelete: (taskId: string, subtaskId?: string) => void
  onPush: (taskId: string, subtaskId?: string) => void
  onCopyTask: (text: string, subtasks: Task[], finish?: FinishPromise) => void
  onTextChange: (taskId: string, text: string, subtaskId?: string) => void
  onAddSubtask: (taskId: string, text: string) => void
  onAddTask: (text: string) => void
  onMoveToToday?: (taskId: string, targetId?: string, position?: ReorderPosition) => void
  onReorderTask: (sourceId: string, targetId: string, position: ReorderPosition) => void
  onReorderSubtask: (taskId: string, sourceId: string, targetId: string, position: ReorderPosition) => void
  onNestTask?: (source: NestSource, targetId: string) => void
  onMoveTaskOut?: (parentId: string, id: string, target?: { id: string; position: ReorderPosition }) => void
  onAIBreakdown: (taskId: string) => void
  onFocusTask: (taskId: string, text: string) => void
  onGoToday: () => void
  onRetryLoad: () => void
}

export function TaskList({
  projects=[], onOpenProject, onAssignProject,
  tasks, loading, loadError, rolloverError, rolloverLoading, selectedTaskId, focusLocked, isCurrentDay, moveTargetLabel,
  onToggle, onDelete, onPush, onCopyTask, onTextChange, onUpdateFinish, onReview,
  onAddSubtask, onAddTask, onMoveToToday, onReorderTask, onReorderSubtask, onNestTask, onMoveTaskOut,
  onAIBreakdown, onFocusTask, onGoToday, onRetryLoad,
}: Props) {
  const [carriedOpen, setCarriedOpen] = useState(() => {
    try { return window.localStorage.getItem('todo-sticky-carried-open-v1') === 'true' }
    catch { return false }
  })
  const [reorderNotice, setReorderNotice] = useState('')
  useEffect(() => {
    try { window.localStorage.setItem('todo-sticky-carried-open-v1', String(carriedOpen)) }
    catch { /* Disclosure remains usable without storage. */ }
  }, [carriedOpen])
  const [carriedLimit, setCarriedLimit] = useState(40)
  const orderedTasks = [...tasks.filter(task => !task.sourceDate), ...tasks.filter(task => task.sourceDate).slice(0, carriedLimit)]
  const dated = tasks.filter(task => !task.sourceDate)
  const openTasks = dated.filter(task => task.status !== 'done' && task.status !== 'stopped')
  const finishedCount = dated.length - openTasks.length
  const firstCarriedId = orderedTasks.find(task => task.sourceDate)?.id
  const carriedCount = tasks.filter(task => task.sourceDate).length
  const [draggedItem, setDraggedItem] = useState<DraggedItem | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)

  const earlierRef = useRef<HTMLButtonElement>(null)
  const draggingEarlier = draggedItem?.kind === 'task' && Boolean(tasks.find(task => task.id === draggedItem.id)?.sourceDate)
  const listRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<{
    item: DraggedItem; pointerId: number; x: number; y: number; active: boolean
  } | null>(null)
  const targetRef = useRef<DropTarget | null>(null)

  // Pointer moves arrive faster than frames. Measure once per frame and
  // re-render the list only when the drop marker actually moves.
  const pendingMove = useRef<{ frame: number; event: PointerEvent<HTMLButtonElement> } | null>(null)
  const cancelPendingMove = () => {
    if (pendingMove.current) cancelAnimationFrame(pendingMove.current.frame)
    pendingMove.current = null
  }
  useEffect(() => cancelPendingMove, [])
  const finishDrag = () => {
    cancelPendingMove()
    gesture.current = null
    targetRef.current = null
    setDraggedItem(null)
    setDropTarget(null)
  }

  const startDrag = (event: PointerEvent<HTMLButtonElement>, item: DraggedItem) => {
    if (event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    event.currentTarget.focus()
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = {
      item, pointerId: event.pointerId, x: event.clientX, y: event.clientY, active: false,
    }
  }

  const moveDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId) return
    if (!current.active && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 4) return
    if (pendingMove.current) { pendingMove.current.event = event; return }
    const frame = requestAnimationFrame(() => {
      const latest = pendingMove.current?.event ?? event
      pendingMove.current = null
      measureDrag(latest)
    })
    pendingMove.current = { frame, event }
  }

  const measureDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current
    const list = listRef.current
    if (!current || current.pointerId !== event.pointerId || !list) return
    if (!current.active) { current.active = true; setDraggedItem(current.item) }
    const bounds = list.getBoundingClientRect()
    let next: DropTarget | null = null
    if (event.clientX >= bounds.left && event.clientX <= bounds.right
      && event.clientY >= bounds.top && event.clientY <= bounds.bottom) {
      if (event.clientY < bounds.top + 24) list.scrollTop -= 12
      if (event.clientY > bounds.bottom - 24) list.scrollTop += 12
      const source = current.item
      const promoting = source.kind === 'task' && isCurrentDay && onMoveToToday
        && tasks.find(task => task.id === source.id)?.sourceDate
        && event.clientY < (earlierRef.current?.getBoundingClientRect().top ?? -Infinity)
      const ids = promoting ? tasks.filter(task => !task.sourceDate).map(task => task.id) : source.kind === 'task'
        ? tasks.filter(task => task.sourceDate === tasks.find(item => item.id === source.id)?.sourceDate).map(task => task.id)
        : tasks.find(task => task.id === source.parentId)?.todaySubtasks.map(task => task.id) ?? []
      const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-reorder-id]'))
        .filter(row => ids.includes(row.dataset.reorderId!))
      // Parent drags span their whole group; step drags stay inside their parent.
      const withinScope = source.kind === 'task' || (rows.length > 0
        && event.clientY >= rows[0].getBoundingClientRect().top - 6
        && event.clientY <= rows[rows.length - 1].getBoundingClientRect().bottom + 6)
      if (promoting && rows.length === 0) next = { kind: 'today', position: 'after' }
      if (withinScope) {
        let distance = Infinity
        for (const row of rows) {
          const rect = row.getBoundingClientRect()
          const center = rect.top + rect.height / 2
          const delta = Math.abs(event.clientY - center)
          if (delta >= distance) continue
          distance = delta
          next = row.dataset.reorderId === source.id ? null : {
            ...(promoting ? { kind: 'today' as const } : source), id: row.dataset.reorderId!, position: event.clientY < center ? 'before' : 'after',
          }
        }
      }
      const nestSource: NestSource = source.kind === 'task' ? { kind: 'task', id: source.id } : { kind: 'subtask', id: source.id, parentId: source.parentId }
      const outside = source.kind === 'subtask' && !withinScope
      const dayRows = Array.from(list.querySelectorAll<HTMLElement>('.task-item.main-task[data-reorder-id]'))
        .filter(row => tasks.some(task => task.id === row.dataset.reorderId && !task.sourceDate))
      for (const row of dayRows) {
        const rect = row.getBoundingClientRect()
        if (event.clientY < rect.top || event.clientY > rect.bottom) continue
        const id = row.dataset.reorderId!
        const band = Math.min(14, rect.height / 4)
        if (event.clientY > rect.top + band && event.clientY < rect.bottom - band && onNestTask && canNestUnder(tasks, nestSource, id)) next = { kind: 'nest', id, position: 'inside' }
        else if (outside && onMoveTaskOut && source.kind === 'subtask' && canMoveOut(tasks, source.parentId, source.id)) next = { kind: 'out', id, position: event.clientY < rect.top + rect.height / 2 ? 'before' : 'after' }
        break
      }
    }
    const previous = targetRef.current
    if (previous?.kind === next?.kind && previous?.id === next?.id && previous?.position === next?.position) return
    targetRef.current = next
    setDropTarget(next)
  }

  const drop = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId) return
    cancelPendingMove()
    if (current.active || Math.hypot(event.clientX - current.x, event.clientY - current.y) >= 4) measureDrag(event)
    const target = targetRef.current
    if (current.active && target) {
      if (current.item.kind === 'task' && target.kind === 'today') {
        onMoveToToday?.(current.item.id, target.id, target.position)
        setReorderNotice(ui("Task moved to Today."))
      } else if (current.item.kind === 'task' && (target.kind === 'task' || target.kind === 'subtask')) {
        onReorderTask(current.item.id, target.id, target.position)
      } else if (target.kind === 'nest') {
        const item = current.item
        onNestTask?.(item.kind === 'task' ? { kind: 'task', id: item.id } : { kind: 'subtask', id: item.id, parentId: item.parentId }, target.id)
        setReorderNotice(ui("Moved into {0}.", [tasks.find(task => task.id === target.id)?.text ?? '']))
      } else if (target.kind === 'out' && current.item.kind === 'subtask') {
        onMoveTaskOut?.(current.item.parentId, current.item.id, { id: target.id, position: target.position })
        setReorderNotice(ui("Step moved up a level."))
      } else if (current.item.kind === 'subtask' && target.kind === 'subtask') {
        onReorderSubtask(current.item.parentId, current.item.id, target.id, target.position)
      }
    }
    finishDrag()
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const dragStateFor = (item: DraggedItem) => {
    if (draggedItem?.kind === item.kind && draggedItem.id === item.id) return 'dragging' as const
    if (item.kind === 'task' && dropTarget?.kind === 'nest' && dropTarget.id === item.id) return 'drop-inside' as const
    if (item.kind === 'task' && dropTarget?.kind === 'out' && dropTarget.id === item.id) return `drop-${dropTarget.position}` as const
    if ((dropTarget?.kind === item.kind || (dropTarget?.kind === 'today' && item.kind === 'task')) && dropTarget?.id === item.id) return `drop-${dropTarget.position}` as const
    return undefined
  }

  const moveTaskByKeyboard = (taskId: string, direction: -1 | 1) => {
    const siblings = tasks.filter(task => task.sourceDate === tasks.find(item => item.id === taskId)?.sourceDate)
    const index = siblings.findIndex(task => task.id === taskId)
    const target = siblings[index + direction]
    if (index === 0 && direction < 0 && isCurrentDay && onMoveToToday && siblings[0]?.sourceDate) {
      onMoveToToday(taskId)
      setReorderNotice(ui("Task moved to Today."))
      return
    }
    if (index < 0 || !target) return
    onReorderTask(taskId, target.id, direction < 0 ? 'before' : 'after')
    setReorderNotice(ui("Task moved {0} {1}.", [direction < 0 ? 'before' : 'after', target.text]))
  }

  const moveSubtaskByKeyboard = (taskId: string, subtaskId: string, direction: -1 | 1) => {
    const parent = tasks.find(task => task.id === taskId)
    const index = parent?.todaySubtasks.findIndex(subtask => subtask.id === subtaskId) ?? -1
    const target = parent?.todaySubtasks[index + direction]
    if (index < 0 || !target) return
    onReorderSubtask(taskId, subtaskId, target.id, direction < 0 ? 'before' : 'after')
    setReorderNotice(ui("Step moved {0} {1}.", [direction < 0 ? 'before' : 'after', target.text]))
  }

  if (loading) {
    return (
      <div className="task-list empty" aria-live="polite">
        <div className="task-empty-state">
          <span className="task-loading-mark" aria-hidden="true" />
          <strong>{ui("Loading your tasks…")}</strong>
        </div>
      </div>
    )
  }

  if (loadError) {
    const cloudOnly = loadError === 'cloud-only'
    return (
      <div className="task-list empty" role="alert">
        <div className="task-empty-state task-load-error">
          <span className="task-empty-mark" aria-hidden="true">↓</span>
          <strong>{cloudOnly ? ui("Tasks are waiting in Dropbox") : ui("Tasks could not be loaded")}</strong>
          <span>
            {cloudOnly
              ? ui("Make index.md available offline in Finder, then try again.")
              : ui("Check that your notebook is available, then retry.")}
          </span>
          <button className="task-empty-today" onClick={onRetryLoad}>{ui("Retry")}</button>
        </div>
      </div>
    )
  }

  if (tasks.length === 0 && !rolloverError && !rolloverLoading) {
    return (
      <div className="task-list empty">
        <div className="task-empty-state">
          <img src={`${import.meta.env.BASE_URL}brand/pipedreams-ink/icon-48.png`} width={28} height={28} style={{borderRadius: 6}} alt="" />
          <strong>{isCurrentDay ? ui("No tasks yet") : ui("No tasks on this day")}</strong>
          {!isCurrentDay && (
            <button className="task-empty-today" onClick={onGoToday}>{ui("Go to today")}</button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="task-list" ref={listRef}>
      {finishedCount > 0 && <div className="day-remainder">
        <span role="status">{ui("{0} on this day", [openTasks.length ? ui("{0} open", [openTasks.length]) : ui("No open tasks")])}</span>
        {openTasks.length > 0 && <button type="button" className="task-text-action" onClick={() => {
          const title = listRef.current?.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(openTasks[0].id)}"] .task-text`)
          title?.focus()
        }}>{ui("Next open task")}</button>}
      </div>}
      <span className="task-reorder-status" role="status" aria-live="polite">{reorderNotice}</span>
      {rolloverLoading && <div className="rollover-error" role="status">{ui("Loading carried tasks…")}</div>}
      {rolloverError && <div className="rollover-error" role="alert">{ui("Some earlier tasks could not be loaded.") + " "}<button onClick={onRetryLoad}>{ui("Retry")}</button>
      </div>}
      {isCurrentDay && onMoveToToday && carriedCount > 0 && !tasks.some(task => !task.sourceDate) && (
        <div className={`today-drop-zone${dropTarget?.kind === 'today' ? ' is-target' : ''}`}>
          {draggingEarlier ? ui("Drop here for Today") : ui("Today is clear")}
        </div>
      )}
      {orderedTasks.map(task => (
        <Fragment key={task.id}>
          {task.id === firstCarriedId && <button
            ref={earlierRef} type="button" className="carried-toggle" aria-expanded={carriedOpen} title={ui("{0} unfinished tasks from earlier dates", [carriedCount])}
            onClick={() => setCarriedOpen(open => !open)}
          >
            <span aria-hidden="true">{carriedOpen ? '▾' : '▸'}</span>
            <span>{ui("Earlier tasks")}</span>{!carriedOpen && <span className="carried-attention" aria-hidden="true" />}<span className="carried-rule" /><span>{carriedCount}</span>
          </button>}
          {(!task.sourceDate || carriedOpen) && <TaskItem
            projects={projects} goalId={effectiveProject(task,projects)} onOpenProject={onOpenProject} onAssignProject={onAssignProject ? (value,step)=>onAssignProject(task.id,value,step):undefined}
            id={task.id}
            sourceDate={task.sourceDate}
            text={task.text}
            status={task.status}
            finish={task.finish}
            onUpdateFinish={onUpdateFinish ? patch => onUpdateFinish(task.id, patch) : undefined}
            onReview={onReview ? decision => onReview(task.id, decision) : undefined}
            isFocusSelected={selectedTaskId === task.id}
            isFocusLocked={focusLocked}
            moveTargetLabel={task.sourceDate && isCurrentDay && onMoveToToday ? ui("today") : moveTargetLabel}
            subtaskMoveTargetLabel={moveTargetLabel}

            todaySubtasks={task.todaySubtasks}
            otherSubtasks={task.otherSubtasks}
            onToggle={() => onToggle(task.id)}
            onDelete={() => onDelete(task.id)}
            onPush={() => task.sourceDate && isCurrentDay && onMoveToToday ? onMoveToToday(task.id) : onPush(task.id)}
            onCopyTask={onCopyTask}
            onTextChange={(t) => onTextChange(task.id, t)}
            sortable={{
              state: dragStateFor({ kind: 'task', id: task.id }),
              label: ui("Reorder {0}", [task.text]),
              onPointerDown: event => startDrag(event, { kind: 'task', id: task.id }),
              onPointerMove: moveDrag,
              onPointerUp: drop,
              onCancel: finishDrag,
              onMove: direction => moveTaskByKeyboard(task.id, direction),
              onIndent: (() => {
                const above = previousDayTask(tasks, task.id)
                return onNestTask && above && canNestUnder(tasks, { kind: 'task', id: task.id }, above)
                  ? () => { onNestTask({ kind: 'task', id: task.id }, above); setReorderNotice(ui("Moved into {0}.", [tasks.find(item => item.id === above)?.text ?? ''])) }
                  : undefined
              })(),
            }}
            getSubtaskSortable={(subtaskId, subtaskText) => ({
              state: dragStateFor({ kind: 'subtask', id: subtaskId, parentId: task.id }),
              label: ui("Reorder {0} within {1}", [subtaskText, task.text]),
              onPointerDown: event => startDrag(event, { kind: 'subtask', id: subtaskId, parentId: task.id }),
              onPointerMove: moveDrag,
              onPointerUp: drop,
              onCancel: finishDrag,
              onMove: direction => moveSubtaskByKeyboard(task.id, subtaskId, direction),
              onOutdent: onMoveTaskOut && canMoveOut(tasks, task.id, subtaskId)
                ? () => { onMoveTaskOut(task.id, subtaskId); setReorderNotice(ui("Step moved up a level.")) }
                : undefined,
            })}
            onFocusSelect={() => onFocusTask(task.id, task.text)}
            onFocusSubtask={(subtaskId, subtaskText) => onFocusTask(subtaskId, subtaskText)}
            selectedFocusId={selectedTaskId}
            onAddSubtask={(t) => onAddSubtask(task.id, t)}
            onAIBreakdown={() => onAIBreakdown(task.id)}
            onToggleSubtask={(sid) => onToggle(task.id, sid)}
            onDeleteSubtask={(sid) => onDelete(task.id, sid)}
            onPushSubtask={(sid) => onPush(task.id, sid)}
            onSubtaskTextChange={(sid, t) => onTextChange(task.id, t, sid)}
          />}
        </Fragment>
      ))}
      {carriedOpen && carriedCount > carriedLimit && <button
        className="carried-toggle" type="button" onClick={() => setCarriedLimit(limit => limit + 40)}
      >{ui("Show more earlier tasks ({0} remaining)", [carriedCount - carriedLimit])}</button>}
      <AddTask inline onAdd={onAddTask} disabled={loading || Boolean(loadError)} />
    </div>
  )
}
