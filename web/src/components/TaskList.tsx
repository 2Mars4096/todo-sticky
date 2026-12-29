import { ui } from '../interfaceLocale'
import { Fragment, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { effectiveProject } from '../projectPlanning'
import { skippedRoutine } from '../routines'
import type { GoalItem, AggregatedTask, Task, FinishPromise } from '../types'
import type { ReorderPosition } from '../hooks/useTasks'
import { TaskItem } from './TaskItem'
import {
  childrenOf, dropPlace, heightOf, indentPlace, locate, maxStepDepth, outdentPlace, siblingsOf, subtreeIds, type TreePlace,
} from '../taskNesting'

/** `parentId` is the task the step belongs to, at any depth. */
type DraggedItem =
  | { kind: 'task'; id: string }
  | { kind: 'subtask'; id: string; parentId: string }

/**
 * One drag moves any task or step of this day: the pointer's height picks the
 * gap between rows, its sideways travel picks the level. The line starts at
 * that level's checkbox and names where the item lands.
 */
type TreeTarget = { kind: 'tree'; id: string; place: TreePlace; level: number; top: number; left: number; label: string }

type DropTarget = (DraggedItem & { position: ReorderPosition }) | { kind: 'today'; id?: string; position: ReorderPosition } | TreeTarget

/** Sideways pointer travel for one level. */
const levelWidth = 24
const firstLine = (text: string) => {
  const line = text.split('\n')[0].trim()
  return line.length > 40 ? line.slice(0, 39) + '…' : line
}

const onSelectedDay = (task: AggregatedTask) => !task.sourceDate && !skippedRoutine(task)

export function DayProgress({tasks}: {tasks: AggregatedTask[]}) {
  const dated = tasks.filter(onSelectedDay)
  const open = dated.filter(task => task.status !== 'done' && task.status !== 'stopped')
  if (!dated.length) return null
  const finished = dated.filter(task => task.status === 'done').length
  const label = ui("Unfinished tasks: {0}", [open.length])
  const indicator = <span className="day-progress" role="status" aria-label={label}>
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle className="track" cx="10" cy="10" r="8" />
      <circle className="value" cx="10" cy="10" r="8" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - finished / dated.length} />
    </svg>
    <span className="day-progress-label">{ui("{0} of {1} complete", [finished, dated.length])}</span>
    <span className="day-progress-short">{finished}/{dated.length}</span>
  </span>
  return open.length ? <button className="next-open" type="button" aria-label={ui("Next open task")}
    title={[label, ui("Next open task")].join(' · ')} onClick={() => {
      document.querySelector<HTMLElement>(`.task-list [data-task-id="${CSS.escape(open[0].id)}"] .task-text`)?.focus()
    }}>{indicator}</button> : indicator
}

interface Props {
  hideCompleted?: boolean
  onShowCompleted?: () => void
  projects?: GoalItem[]
  onOpenProject?: (id:string)=>void
  onAssignProject?: (taskId:string,goalId:string,subtaskId?:string)=>void

  tasks: AggregatedTask[]
  loading?: boolean
  /** The open day, yyyy-MM-dd; changing it turns the page. */
  dateKey?: string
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
  /** Moves a task or step of this day to another place or level; false when nothing moved. */
  onPlaceTask?: (id: string, place: TreePlace) => boolean
  onAIBreakdown: (taskId: string) => void
  breakdownDrafts?: Record<string, string[]>
  onFocusTask: (taskId: string, text: string) => void
  onGoToday: () => void
  onRetryLoad: () => void
}

export function TaskList({
  hideCompleted = false, onShowCompleted, projects=[], onOpenProject, onAssignProject,
  tasks, loading, dateKey, loadError, rolloverError, rolloverLoading, selectedTaskId, focusLocked, isCurrentDay, moveTargetLabel,
  onToggle, onDelete, onPush, onCopyTask, onTextChange, onUpdateFinish, onReview,
  onAddSubtask, onAddTask, onMoveToToday, onReorderTask, onReorderSubtask, onPlaceTask,
  onAIBreakdown, breakdownDrafts, onFocusTask, onGoToday, onRetryLoad,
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
  const dated = tasks.filter(task => onSelectedDay(task) && (!hideCompleted || (task.status !== 'done' && task.status !== 'stopped')))
  const orderedTasks = [...dated, ...tasks.filter(task => task.sourceDate).slice(0, carriedLimit)]
  const firstCarriedId = orderedTasks.find(task => task.sourceDate)?.id
  const carriedCount = tasks.filter(task => task.sourceDate).length
  // A task added to an open day is washed with fresh ink once; a day that loads is not.
  const knownIds = useRef<Set<string> | null>(null)
  const [freshId, setFreshId] = useState('')
  const datedIds = dated.map(task => task.id).join('\n')
  useEffect(() => {
    if (loading) { knownIds.current = null; return }
    const ids = new Set(datedIds ? datedIds.split('\n') : [])
    const known = knownIds.current
    knownIds.current = ids
    if (!known) return
    const added = [...ids].filter(id => !known.has(id))
    if (added.length === 1 && [...known].every(id => ids.has(id))) {
      setFreshId(added[0])
      // In a small window the new row can land below the fold.
      listRef.current?.querySelector(`[data-task-id="${CSS.escape(added[0])}"]`)?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [datedIds, loading])
  const [draggedItem, setDraggedItem] = useState<DraggedItem | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)

  const earlierRef = useRef<HTMLButtonElement>(null)
  const draggingEarlier = draggedItem?.kind === 'task' && Boolean(tasks.find(task => task.id === draggedItem.id)?.sourceDate)
  const listRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<{
    item: DraggedItem; pointerId: number; x: number; y: number; active: boolean
    /** Set for rows of this day's tree. */
    tree?: { depth: number; height: number; exclude: Set<string>; baseX: number; indent: number }
  } | null>(null)
  const targetRef = useRef<DropTarget | null>(null)
  // Opening another day slides it in from the side it lies on.
  const shownDay = useRef(dateKey)
  useEffect(() => {
    if (loading || !dateKey || shownDay.current === dateKey) return
    const from = shownDay.current && shownDay.current > dateKey ? -16 : 16
    shownDay.current = dateKey
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    listRef.current?.animate?.([{ opacity: 0, transform: `translateX(${from}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.25, 1, .5, 1)' })
  }, [dateKey, loading])
  // Moving into a task whose steps are folded shows them.
  const [reveal, setReveal] = useState<{ id: string; count: number }>({ id: '', count: 0 })

  const isCarried = (item: DraggedItem) => Boolean(tasks.find(task => task.id === (item.kind === 'task' ? item.id : item.parentId))?.sourceDate)
  const draggedIds = useMemo(() => {
    if (!draggedItem || isCarried(draggedItem)) return null
    const found = locate(tasks, draggedItem.id)
    return found ? subtreeIds(found.node) : null
  }, [draggedItem, tasks])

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

  /** Geometry read once per drag: the task checkbox's x and one level's indent. */
  const treeGeometry = (list: HTMLElement, item: DraggedItem) => {
    if (isCarried(item)) return undefined
    const found = locate(tasks, item.id)
    if (!found) return undefined
    const bounds = list.getBoundingClientRect()
    const check = list.querySelector<HTMLElement>('[data-tree-depth="0"] .task-checkbox')
    const box = check?.getBoundingClientRect()
    const square = check ? parseFloat(getComputedStyle(check, '::before').width) || 14 : 14
    return {
      depth: found.depth, height: heightOf(found.node), exclude: subtreeIds(found.node),
      baseX: box ? box.left - bounds.left + (box.width - square) / 2 : 29,
      indent: parseFloat(getComputedStyle(list).getPropertyValue('--step-indent')) || 20,
    }
  }

  const measureTree = (event: PointerEvent<HTMLButtonElement>, list: HTMLElement): TreeTarget | null => {
    const current = gesture.current!
    const tree = current.tree!
    // Earlier tasks keep their own dates.
    if (earlierRef.current && event.clientY > earlierRef.current.getBoundingClientRect().top) return null
    const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-tree-depth]'))
      .filter(row => !tree.exclude.has(row.dataset.reorderId!))
    let gap = 0
    for (const row of rows) {
      const rect = row.getBoundingClientRect()
      if (event.clientY <= rect.top + rect.height / 2) break
      gap++
    }
    const above = rows[gap - 1], below = rows[gap]
    // Level: dragged depth plus sideways travel, between the row below's level
    // and one deeper than the row above, never past the deepest step level.
    const minLevel = below ? Number(below.dataset.treeDepth) : 0
    const maxLevel = Math.min(above ? Number(above.dataset.treeDepth) + 1 : 0, maxStepDepth - tree.height)
    if (maxLevel < minLevel) return null
    // Without a place handler only the order among siblings can change.
    const level = onPlaceTask
      ? Math.max(minLevel, Math.min(maxLevel, tree.depth + Math.round((event.clientX - current.x) / levelWidth)))
      : tree.depth
    if (level < minLevel || level > maxLevel) return null
    const place = dropPlace(tasks, current.item.id, above?.dataset.reorderId, below?.dataset.reorderId, level)
    if (!place || (!onPlaceTask && place.parentId !== locate(tasks, current.item.id)?.parentId)) return null
    const parent = place.parentId ? locate(tasks, place.parentId)?.node : undefined
    const bounds = list.getBoundingClientRect()
    const edge = below ? below.getBoundingClientRect().top : above!.getBoundingClientRect().bottom
    return {
      kind: 'tree', id: current.item.id, place, level,
      top: Math.round(edge - bounds.top + list.scrollTop), left: Math.round(tree.baseX + level * tree.indent),
      label: parent ? ui("Step of “{0}”", [firstLine(parent.text)]) : ui("Task"),
    }
  }

  const measureDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current
    const list = listRef.current
    if (!current || current.pointerId !== event.pointerId || !list) return
    if (!current.active) {
      current.active = true
      current.tree = treeGeometry(list, current.item)
      setDraggedItem(current.item)
    }
    const bounds = list.getBoundingClientRect()
    let next: DropTarget | null = null
    if (event.clientX >= bounds.left && event.clientX <= bounds.right
      && event.clientY >= bounds.top && event.clientY <= bounds.bottom) {
      if (event.clientY < bounds.top + 24) list.scrollTop -= 12
      if (event.clientY > bounds.bottom - 24) list.scrollTop += 12
      const source = current.item
      if (current.tree) next = measureTree(event, list)
      else {
        // Earlier tasks reorder within their date or move to Today; their steps
        // reorder within their own list.
        const promoting = source.kind === 'task' && isCurrentDay && onMoveToToday
          && event.clientY < (earlierRef.current?.getBoundingClientRect().top ?? -Infinity)
        const root = tasks.find(task => task.id === (source.kind === 'task' ? source.id : source.parentId))
        const ids = promoting ? tasks.filter(task => !task.sourceDate).map(task => task.id) : source.kind === 'task'
          ? tasks.filter(task => task.sourceDate === root?.sourceDate).map(task => task.id)
          : (root && siblingsOf(root.todaySubtasks, source.id) || []).map(task => task.id)
        const scopeOf = (id: string) => source.kind === 'task' ? id : source.parentId
        const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-reorder-id]'))
          .filter(row => ids.includes(row.dataset.reorderId!) && row.dataset.reorderScope === scopeOf(row.dataset.reorderId!))
        // Task drags span their whole group; step drags stay inside their list.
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
      }
    }
    const previous = targetRef.current
    if (previous?.kind === 'tree' || next?.kind === 'tree') {
      if (previous?.kind === 'tree' && next?.kind === 'tree' && previous.place.parentId === next.place.parentId
        && previous.place.index === next.place.index && previous.level === next.level && previous.top === next.top) return
    } else if (previous?.kind === next?.kind && previous?.id === next?.id && previous?.position === next?.position) return
    targetRef.current = next
    setDropTarget(next)
  }

  /** Applies a move within this day's tree and announces it. */
  const commitPlace = (id: string, place: TreePlace, refocus = false) => {
    const source = locate(tasks, id)
    if (!source) return
    const parent = place.parentId ? locate(tasks, place.parentId) : null
    const siblings = place.parentId === null ? tasks.filter(task => !task.sourceDate) : childrenOf(parent!.node)
    if (onPlaceTask) {
      if (!onPlaceTask(id, place)) return
    } else {
      // Order only: the same list, before the item now at that index.
      if (source.parentId !== place.parentId) return
      const others = siblings.filter(item => item.id !== id)
      const index = place.index > source.index ? place.index - 1 : place.index
      const target = others[index] ?? others[others.length - 1]
      if (!target) return
      const position = others[index] ? 'before' : 'after'
      if (source.parentId === null) onReorderTask(id, target.id, position)
      else onReorderSubtask(source.path[0], id, target.id, position)
    }
    if (parent && source.path.includes(parent.node.id) && parent.node.id !== source.parentId) {
      setReorderNotice(ui("Step moved up a level."))
    } else if (parent && parent.node.id !== source.parentId) {
      setReorderNotice(ui("Moved into {0}.", [parent.node.text]))
      const rootId = parent.path[0] ?? parent.node.id
      setReveal(value => ({ id: rootId, count: value.count + 1 }))
    } else if (!parent && source.parentId !== null) {
      setReorderNotice(ui("Step moved up a level."))
    } else {
      // Moving down lands after the item above the gap; moving up, before the one below.
      const down = place.index > source.index
      const target = down ? siblings[place.index - 1] : siblings[place.index]
      if (target) setReorderNotice(ui(source.parentId === null ? "Task moved {0} {1}." : "Step moved {0} {1}.", [down ? 'after' : 'before', target.text]))
    }
    if (refocus) {
      // The row may move to another branch; keep the keyboard on its grip.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        listRef.current?.querySelector<HTMLElement>(`[data-tree-depth][data-reorder-id="${CSS.escape(id)}"] .task-drag-handle`)?.focus()
      }))
    }
  }

  const drop = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId) return
    cancelPendingMove()
    if (current.active || Math.hypot(event.clientX - current.x, event.clientY - current.y) >= 4) measureDrag(event)
    const target = targetRef.current
    if (current.active && target) {
      if (target.kind === 'tree') {
        commitPlace(target.id, target.place)
      } else if (current.item.kind === 'task' && target.kind === 'today') {
        onMoveToToday?.(current.item.id, target.id, target.position)
        setReorderNotice(ui("Task moved to Today."))
      } else if (current.item.kind === 'task' && target.kind === 'task') {
        onReorderTask(current.item.id, target.id, target.position)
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
    // A dragged item carries its steps.
    if (draggedIds?.has(item.id) && !isCarried(item)) return 'dragging' as const
    if ((dropTarget?.kind === item.kind || (dropTarget?.kind === 'today' && item.kind === 'task')) && dropTarget?.id === item.id) return `drop-${dropTarget.position}` as const
    return undefined
  }

  const moveTaskByKeyboard = (taskId: string, direction: -1 | 1) => {
    const siblings = orderedTasks.filter(task => task.sourceDate === tasks.find(item => item.id === taskId)?.sourceDate)
    const index = siblings.findIndex(task => task.id === taskId)
    const target = siblings[index + direction]
    if (index === 0 && direction < 0 && isCurrentDay && onMoveToToday && siblings[0]?.sourceDate) {
      onMoveToToday(taskId)
      setReorderNotice(ui("Task moved to Today."))
      return
    }
    if (index < 0 || !target) return
    onReorderTask(taskId, target.id, direction < 0 ? 'before' : 'after')
    setReorderNotice(direction < 0 ? ui("Task moved before {0}.", [target.text]) : ui("Task moved after {0}.", [target.text]))
  }

  const moveSubtaskByKeyboard = (taskId: string, subtaskId: string, direction: -1 | 1) => {
    const parent = tasks.find(task => task.id === taskId)
    const siblings = parent ? siblingsOf(parent.todaySubtasks, subtaskId) ?? [] : []
    const index = siblings.findIndex(subtask => subtask.id === subtaskId)
    const target = siblings[index + direction]
    if (index < 0 || !target) return
    onReorderSubtask(taskId, subtaskId, target.id, direction < 0 ? 'before' : 'after')
    setReorderNotice(direction < 0 ? ui("Step moved before {0}.", [target.text]) : ui("Step moved after {0}.", [target.text]))
  }

  /** Alt+Arrow Right / Left and the Indent / Move out actions, at every level of this day. */
  const levelActions = (id: string, carried: boolean) => {
    if (carried || !onPlaceTask) return {}
    const indent = indentPlace(tasks, id)
    const outdent = outdentPlace(tasks, id)
    return {
      onIndent: indent ? () => commitPlace(id, indent, true) : undefined,
      onOutdent: outdent ? () => commitPlace(id, outdent, true) : undefined,
    }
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

  if (orderedTasks.length === 0 && !rolloverError && !rolloverLoading) {
    return (
      <div className="task-list empty" ref={listRef}>
        <div className="task-empty-state">
          <img src={`${import.meta.env.BASE_URL}brand/pipedreams-ink/icon-48.png`} width={28} height={28} style={{borderRadius: 6}} alt="" />
          <strong>{hideCompleted && tasks.some(onSelectedDay) ? ui("No open tasks on this day") : isCurrentDay ? ui("No tasks yet") : ui("No tasks on this day")}</strong>
          {hideCompleted && tasks.some(onSelectedDay) && <button className="task-empty-today" onClick={onShowCompleted}>
            {ui("Show finished tasks")}
          </button>}
          {!isCurrentDay && (
            <button className="task-empty-today" onClick={onGoToday}>{ui("Go to today")}</button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="task-list" ref={listRef}>
      <span className="task-reorder-status" role="status" aria-live="polite">{reorderNotice}</span>
      {dropTarget?.kind === 'tree' && <div className="tree-drop-line" aria-hidden="true" style={{ top: dropTarget.top, left: dropTarget.left }}>
        <span className="tree-drop-label">{dropTarget.label}</span>
      </div>}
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
          {(!task.sourceDate || carriedOpen) && <TaskItem fresh={task.id === freshId}
            projects={projects} goalId={effectiveProject(task,projects)} onOpenProject={onOpenProject} onAssignProject={onAssignProject ? (value,step)=>onAssignProject(task.id,value,step):undefined}
            id={task.id}
            originalId={task.originalId}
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
            revealSteps={reveal.id === task.id ? reveal.count : undefined}
            depth={0}
            sortable={{
              state: dragStateFor({ kind: 'task', id: task.id }),
              label: ui("Reorder {0}", [task.text]),
              scope: task.id,
              tree: !task.sourceDate,
              onPointerDown: event => startDrag(event, { kind: 'task', id: task.id }),
              onPointerMove: moveDrag,
              onPointerUp: drop,
              onCancel: finishDrag,
              onMove: direction => moveTaskByKeyboard(task.id, direction),
              ...levelActions(task.id, Boolean(task.sourceDate)),
            }}
            getSubtaskSortable={(subtaskId, subtaskText, parentText) => ({
              state: dragStateFor({ kind: 'subtask', id: subtaskId, parentId: task.id }),
              label: ui("Reorder {0} within {1}", [subtaskText, parentText]),
              scope: task.id,
              tree: !task.sourceDate,
              onPointerDown: event => startDrag(event, { kind: 'subtask', id: subtaskId, parentId: task.id }),
              onPointerMove: moveDrag,
              onPointerUp: drop,
              onCancel: finishDrag,
              onMove: direction => moveSubtaskByKeyboard(task.id, subtaskId, direction),
              ...levelActions(subtaskId, Boolean(task.sourceDate)),
            })}
            onFocusSelect={() => onFocusTask(task.id, task.text)}
            onFocusSubtask={(subtaskId, subtaskText) => onFocusTask(subtaskId, subtaskText)}
            selectedFocusId={selectedTaskId}
            onAddSubtask={(t) => onAddSubtask(task.id, t)}
            onAIBreakdown={() => onAIBreakdown(task.id)}
            draftSteps={breakdownDrafts?.[task.id]}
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
    </div>
  )
}
