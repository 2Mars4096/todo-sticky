import { format } from 'date-fns'
import { ui } from './interfaceLocale'
import type { AggregatedTask, Task } from './types'
import type { PlannedBlock } from './taskPlanning'
import { planStepPrefix, planTextHash, isReplaceablePlanStep } from './taskPlanning'
import { isRoutineTask, skippedRoutine } from './routines'
import { mapStep, siblingsOf, stepPath } from './taskNesting'
import { undoBriefDraft, type DraftField } from './taskBrief'

interface PositionedTask {
  task: AggregatedTask
  index: number
  previousId?: string
  nextId?: string
}

export type TaskUndo = {
  kind: 'delete'
  date: string
  label: string
  root: PositionedTask
  /** `parentId` is the step that held it; absent for a step of the task itself. */
  step?: { task: Task; index: number; previousId?: string; nextId?: string; parentId?: string }
} | {
  /** A task or step was finished or reopened; `states` holds every status in its tree. */
  kind: 'status'
  date: string
  label: string
  taskId: string
  states: Record<string, { status: Task['status']; reviewReady?: boolean }>
} | {
  /** A task or step moved to another place or level. */
  kind: 'structure'
  date: string
  label: string
  before: AggregatedTask[]
  after: AggregatedTask[]
} | {
  /** A drafted brief filled these empty fields of one task. */
  kind: 'brief'
  date: string
  label: string
  taskId: string
  filled: Partial<Record<DraftField, unknown>>
} | {
  kind: 'plan'
  date: string
  label: string
  before: AggregatedTask[]
  after: AggregatedTask[]
}

function insertAtOriginalPosition<T extends { id: string }>(
  items: T[], item: T, index: number, previousId?: string, nextId?: string,
): T[] {
  if (items.some(candidate => candidate.id === item.id)) return items
  const nextIndex = items.findIndex(candidate => candidate.id === nextId)
  const previousIndex = items.findIndex(candidate => candidate.id === previousId)
  const insertAt = nextIndex >= 0 ? nextIndex : previousIndex >= 0 ? previousIndex + 1 : Math.min(index, items.length)
  return [...items.slice(0, insertAt), item, ...items.slice(insertAt)]
}

export function deleteWithUndo(tasks: AggregatedTask[], date: string, taskId: string, subtaskId?: string, today = format(new Date(), 'yyyy-MM-dd')) {
  const index = tasks.findIndex(task => task.id === taskId)
  if (index < 0) return null
  const task = tasks[index]
  const root = { task, index, previousId: tasks[index - 1]?.id, nextId: tasks[index + 1]?.id }
  if (subtaskId) {
    const path = stepPath(task.todaySubtasks, subtaskId)
    if (!path) return null
    const step = path[path.length - 1]
    const parent = path.length > 1 ? path[path.length - 2] : undefined
    const siblings = parent ? parent.subtasks : task.todaySubtasks
    const stepIndex = siblings.findIndex(item => item.id === subtaskId)
    const undo: TaskUndo = {
      kind: 'delete', date, label: ui("Step deleted"), root,
      step: {
        task: step, index: stepIndex, previousId: siblings[stepIndex - 1]?.id, nextId: siblings[stepIndex + 1]?.id,
        ...(parent ? { parentId: parent.id } : {}),
      },
    }
    const remove = (list: Task[]) => list.filter(child => child.id !== subtaskId)
    return { undo, tasks: tasks.map(candidate => candidate.id !== taskId ? candidate : {
      ...candidate,
      todaySubtasks: parent ? mapStep(candidate.todaySubtasks, parent.id, item => ({ ...item, subtasks: remove(item.subtasks) })) : remove(candidate.todaySubtasks),
    }) }
  }
  if (date === today && isRoutineTask(taskId, date) && !skippedRoutine(task)) {
    const skipped: AggregatedTask = { id: task.id, text: task.text, status: 'stopped', todaySubtasks: [], otherSubtasks: [] }
    const undo: TaskUndo = { kind: 'delete', date, label: ui("Routine skipped for today"), root }
    return { undo, tasks: [...tasks.filter(candidate => candidate.id !== taskId), skipped] }
  }
  const undo: TaskUndo = { kind: 'delete', date, label: ui("Task deleted"), root }
  return { undo, tasks: tasks.filter(candidate => candidate.id !== taskId) }
}

export function applyPlanWithUndo(tasks: AggregatedTask[], date: string, schedule: PlannedBlock[], batchId: string) {
  let sequence = 0
  const next = tasks.map(task => {
    if (task.status === 'done' || task.status === 'stopped') return task
    const retained = task.todaySubtasks.filter(step => !isReplaceablePlanStep(step, date))
    const blocks = schedule.filter(block => block.taskId === task.id)
    const planned: Task[] = []
    for (const block of blocks) {
      const who = block.assignedTo !== 'human' ? ` [${block.assignedTo}]` : ''
      const text = `⏰ ${block.time}–${block.endTime}${who} ${block.action}`
      // Keep historical/user-authored equivalents rather than append the same block twice.
      if (retained.some(step => step.text === text)) continue
      planned.push({ id: `${planStepPrefix(date)}${batchId}_${sequence++}_h${planTextHash(text)}`, text, status: 'todo', subtasks: [],
        ...(task.goalId ? { goalId: task.goalId } : {}),
      })
    }
    if (!planned.length && retained.length === task.todaySubtasks.length) return task
    return {
      ...task,
      finish: planned.length && task.finish ? { ...task.finish, reviewReady: false } : task.finish,
      todaySubtasks: [...retained, ...planned],
    }
  })
  const changedIds = new Set(tasks.filter((task, index) => task !== next[index]).map(task => task.id))
  if (!changedIds.size) return null
  const undo: TaskUndo = {
    kind: 'plan', date, label: ui("Plan applied"),
    before: tasks.filter(task => changedIds.has(task.id)),
    after: next.filter(task => changedIds.has(task.id)),
  }
  return { tasks: next, undo }
}

/** Reverse only the recorded operation; later edits and new tasks remain intact. */
/** Completing a parent finishes its steps too, so undo has to remember each of them. */
export function statusUndo(date: string, before: AggregatedTask, label: string): TaskUndo {
  const states: Record<string, { status: Task['status']; reviewReady?: boolean }> = {
    [before.id]: { status: before.status, reviewReady: before.finish?.reviewReady },
  }
  const collect = (steps: Task[]) => steps.forEach(step => { states[step.id] = { status: step.status, reviewReady: step.finish?.reviewReady }; collect(step.subtasks) })
  collect(before.todaySubtasks)
  return { kind: 'status', date, label, taskId: before.id, states }
}

export function restoreTaskChange(tasks: AggregatedTask[], undo: TaskUndo): AggregatedTask[] {
  if (undo.kind === 'status') {
    // Only statuses return; steps, text and dates edited since then stay.
    const state = <T extends { id: string; status: Task['status']; finish?: Task['finish'] }>(item: T): T => {
      const old = undo.states[item.id]
      return old ? { ...item, status: old.status, ...(item.finish ? { finish: { ...item.finish, reviewReady: old.reviewReady } } : {}) } : item
    }
    const steps = (list: Task[]): Task[] => list.map(step => ({ ...state(step), subtasks: steps(step.subtasks) }))
    return tasks.map(task => task.id === undo.taskId ? { ...state(task), todaySubtasks: steps(task.todaySubtasks) } : task)
  }
  if (undo.kind === 'brief') {
    // Only fields still holding the drafted value return; edits made since stay.
    return tasks.map(task => task.id === undo.taskId ? { ...task, finish: undoBriefDraft(task.finish, undo.filled) } : task)
  }
  if (undo.kind === 'structure') {
    // Only while the day is exactly as the move left it, so later edits stay.
    const day = tasks.filter(task => !task.sourceDate)
    if (JSON.stringify(day) !== JSON.stringify(undo.after)) return tasks
    return [...undo.before, ...tasks.filter(task => task.sourceDate)]
  }
  if (undo.kind === 'delete') {
    const { root, step } = undo
    if (!step) tasks = tasks.filter(task => task.id !== root.task.id || !skippedRoutine(task))
    if (!step || !tasks.some(task => task.id === root.task.id)) {
      return insertAtOriginalPosition(tasks, root.task, root.index, root.previousId, root.nextId)
    }
    const reopens = (status: Task['status']) => (status === 'done' || status === 'stopped')
      && step.task.status !== 'done' && step.task.status !== 'stopped'
    return tasks.map(task => {
      if (task.id !== root.task.id) return task
      // A step returns to the step that held it; if that step is gone, to the task.
      const parent = step.parentId ? stepPath(task.todaySubtasks, step.parentId) : null
      if (siblingsOf(task.todaySubtasks, step.task.id)) return task
      const steps = parent
        ? mapStep(task.todaySubtasks, step.parentId!, item => {
          const subtasks = insertAtOriginalPosition(item.subtasks, step.task, step.index, step.previousId, step.nextId)
          return subtasks === item.subtasks ? item : { ...item, status: reopens(item.status) ? 'partial' : item.status, subtasks }
        }, item => reopens(item.status) ? { ...item, status: 'partial' } : item)
        : insertAtOriginalPosition(task.todaySubtasks, step.task, step.index, step.previousId, step.nextId)
      if (steps === task.todaySubtasks) return task
      return {
        ...task,
        status: reopens(task.status) ? 'partial' : task.status,
        finish: reopens(task.status) && task.finish ? { ...task.finish, reviewReady: false } : task.finish,
        todaySubtasks: steps,
      }
    })
  }
  return tasks.map(task => {
    const before = undo.before.find(candidate => candidate.id === task.id)
    const after = undo.after.find(candidate => candidate.id === task.id)
    if (!before || !after) return task
    const beforeIds = new Set(before.todaySubtasks.map(step => step.id))
    const afterIds = new Set(after.todaySubtasks.map(step => step.id))
    const added = new Map(after.todaySubtasks.filter(step => !beforeIds.has(step.id)).map(step => [step.id, step]))
    // A completed or subsequently edited block has become the user's work; retain it.
    let steps = task.todaySubtasks.filter(step => !added.has(step.id) || JSON.stringify(step) !== JSON.stringify(added.get(step.id)))
    before.todaySubtasks.forEach((step, index) => {
      const closedAfterPlanning = task.status === 'done' || task.status === 'stopped'
      const unfinished = step.status !== 'done' && step.status !== 'stopped'
      if (!afterIds.has(step.id) && !(closedAfterPlanning && unfinished)) {
        steps = insertAtOriginalPosition(steps, step, index, before.todaySubtasks[index - 1]?.id, before.todaySubtasks[index + 1]?.id)
      }
    })
    const untouchedSteps = JSON.stringify(task.todaySubtasks) === JSON.stringify(after.todaySubtasks)
    const unchangedOpenStatus = task.status === after.status && task.status !== 'done' && task.status !== 'stopped'
    return {
      ...task,
      finish: unchangedOpenStatus && untouchedSteps && JSON.stringify(task.finish) === JSON.stringify(after.finish) ? before.finish : task.finish,
      todaySubtasks: steps,
    }
  })
}
