import type { AggregatedTask, Task } from './types'

export type NestSource = { kind: 'task'; id: string } | { kind: 'subtask'; id: string; parentId: string }
export type Placement = 'before' | 'after'

const closed = (status: Task['status']) => status === 'done' || status === 'stopped'

/** Where a task can become a step: a different task listed on this day. */
function dayTask(tasks: AggregatedTask[], id: string) {
  const task = tasks.find(item => item.id === id)
  return task && !task.sourceDate ? task : undefined
}

/**
 * Whether `source` may become the last step of `targetId`. The web notebook
 * shows one level of steps, so a task that already has steps stays a task.
 * Carried tasks belong to earlier days and never move between parents.
 */
export function canNestUnder(tasks: AggregatedTask[], source: NestSource, targetId: string) {
  const target = dayTask(tasks, targetId)
  if (!target || source.id === targetId) return false
  if (source.kind === 'task') {
    const task = dayTask(tasks, source.id)
    return Boolean(task && !task.todaySubtasks.length)
  }
  const parent = dayTask(tasks, source.parentId)
  return Boolean(parent && source.parentId !== targetId && parent.todaySubtasks.some(step => step.id === source.id))
}

/** Moves a task or step, with all of its own steps, to the end of another task's steps. */
export function nestUnder(tasks: AggregatedTask[], source: NestSource, targetId: string): AggregatedTask[] | null {
  if (!canNestUnder(tasks, source, targetId)) return null
  let moved: Task | undefined
  let remaining: AggregatedTask[]
  if (source.kind === 'task') {
    const task = dayTask(tasks, source.id)!
    moved = {
      id: task.id, text: task.text, status: task.status, subtasks: [],
      ...(task.finish ? { finish: task.finish } : {}),
      ...(task.goalId ? { goalId: task.goalId } : {}),
      ...(task.goalStepId ? { goalStepId: task.goalStepId } : {}),
    }
    remaining = tasks.filter(item => item.id !== source.id)
  } else {
    remaining = tasks.map(item => {
      if (item.id !== source.parentId) return item
      moved = item.todaySubtasks.find(step => step.id === source.id)
      return { ...item, todaySubtasks: item.todaySubtasks.filter(step => step.id !== source.id) }
    })
  }
  if (!moved) return null
  const step = moved
  return remaining.map(item => {
    if (item.id !== targetId) return item
    // An open step reopens a finished task, as adding a step does.
    const reopen = closed(item.status) && !closed(step.status)
    return {
      ...item,
      ...(reopen ? { status: 'partial' as const, finish: item.finish ? { ...item.finish, reviewReady: false } : undefined } : {}),
      todaySubtasks: [...item.todaySubtasks, step],
    }
  })
}

/** Whether step `id` of `parentId` can become a task of its own. */
export function canMoveOut(tasks: AggregatedTask[], parentId: string, id: string) {
  const parent = dayTask(tasks, parentId)
  return Boolean(parent?.todaySubtasks.some(step => step.id === id))
}

/**
 * Moves a step up a level, keeping its own steps. It lands right after its
 * former parent, or before/after another task on this day.
 */
export function moveOut(tasks: AggregatedTask[], parentId: string, id: string, target?: { id: string; position: Placement }): AggregatedTask[] | null {
  if (!canMoveOut(tasks, parentId, id)) return null
  const parent = dayTask(tasks, parentId)!
  const step = parent.todaySubtasks.find(item => item.id === id)!
  const lifted: AggregatedTask = {
    id: step.id, text: step.text, status: step.status, todaySubtasks: step.subtasks ?? [], otherSubtasks: [],
    ...(step.finish ? { finish: step.finish } : {}),
    ...((step.goalId ?? parent.goalId) ? { goalId: step.goalId ?? parent.goalId } : {}),
    ...(step.goalStepId ? { goalStepId: step.goalStepId } : {}),
  }
  const next = tasks.map(item => item.id === parentId ? { ...item, todaySubtasks: item.todaySubtasks.filter(other => other.id !== id) } : item)
  const anchor = target && dayTask(next, target.id) ? target : { id: parentId, position: 'after' as const }
  const index = next.findIndex(item => item.id === anchor.id)
  next.splice(anchor.position === 'after' ? index + 1 : index, 0, lifted)
  return next
}

/** The task directly above `id` on this day, which Indent nests it under. */
export function previousDayTask(tasks: AggregatedTask[], id: string) {
  const day = tasks.filter(task => !task.sourceDate)
  const index = day.findIndex(task => task.id === id)
  return index > 0 ? day[index - 1].id : undefined
}
