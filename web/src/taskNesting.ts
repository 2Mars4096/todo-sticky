import { skippedRoutine } from './routines'
import type { AggregatedTask, Task } from './types'

/** Steps nest up to 12 levels below a task, as on the phone. */
export const maxStepDepth = 12

/**
 * Where a moved task or step lands: `index` in the steps of `parentId`, or in
 * the day's tasks when `parentId` is null. The index counts the list as it is
 * before the move, so the same place can be checked and then applied.
 */
export interface TreePlace { parentId: string | null; index: number }

type TreeNode = Task | AggregatedTask

export interface Located {
  node: TreeNode
  /** Null for a task of the day. */
  parentId: string | null
  index: number
  depth: number
  /** Ancestor ids from the day's task down to the parent. */
  path: string[]
}

const closed = (status: Task['status']) => status === 'done' || status === 'stopped'
const today = (tasks: AggregatedTask[]) => tasks.filter(task => !task.sourceDate)
export const childrenOf = (node: TreeNode): Task[] => ('todaySubtasks' in node ? node.todaySubtasks : node.subtasks) ?? []

/** Finds `id` among `steps` at any depth: its ancestors, then the step itself. */
export function stepPath(steps: Task[], id: string): Task[] | null {
  for (const step of steps) {
    if (step.id === id) return [step]
    const below = stepPath(step.subtasks ?? [], id)
    if (below) return [step, ...below]
  }
  return null
}

export function findStep(steps: Task[], id: string): Task | undefined {
  const path = stepPath(steps, id)
  return path ? path[path.length - 1] : undefined
}

/**
 * Replaces step `id` (at any depth) by `update(step)`. `ancestor` runs on each
 * step whose children changed, nearest first, so callers can keep the parents'
 * status consistent. Unchanged branches keep their identity.
 */
export function mapStep(steps: Task[], id: string, update: (step: Task) => Task, ancestor: (step: Task) => Task = step => step): Task[] {
  let changed = false
  const next = steps.map(step => {
    if (step.id === id) { changed = true; return update(step) }
    const children = step.subtasks ?? []
    const mapped = mapStep(children, id, update, ancestor)
    if (mapped === children) return step
    changed = true
    return ancestor({ ...step, subtasks: mapped })
  })
  return changed ? next : steps
}

/** Applies `update` to the step list (at any depth) that holds `id`. */
export function mapSiblings(steps: Task[], id: string, update: (list: Task[]) => Task[]): Task[] {
  if (steps.some(step => step.id === id)) return update(steps)
  let changed = false
  const next = steps.map(step => {
    const children = step.subtasks ?? []
    const mapped = mapSiblings(children, id, update)
    if (mapped === children) return step
    changed = true
    return { ...step, subtasks: mapped }
  })
  return changed ? next : steps
}

/** The list (at any depth) that holds step `id`. */
export function siblingsOf(steps: Task[], id: string): Task[] | null {
  if (steps.some(step => step.id === id)) return steps
  for (const step of steps) {
    const found = siblingsOf(step.subtasks ?? [], id)
    if (found) return found
  }
  return null
}

/** Locates a task or step of this day. Carried tasks never change parents. */
export function locate(tasks: AggregatedTask[], id: string): Located | null {
  const visit = (list: TreeNode[], parentId: string | null, depth: number, path: string[]): Located | null => {
    for (let index = 0; index < list.length; index++) {
      const node = list[index]
      if (node.id === id) return { node, parentId, index, depth, path }
      const found = visit(childrenOf(node), node.id, depth + 1, [...path, node.id])
      if (found) return found
    }
    return null
  }
  return visit(today(tasks), null, 0, [])
}

/** Levels of steps below `node`: 0 without steps. */
export function heightOf(node: TreeNode): number {
  const children = childrenOf(node)
  return children.length ? 1 + Math.max(...children.map(heightOf)) : 0
}

export function subtreeIds(node: TreeNode, into = new Set<string>()) {
  into.add(node.id)
  childrenOf(node).forEach(child => subtreeIds(child, into))
  return into
}

/**
 * Whether `id` with its steps may move to `place`: never into itself or its
 * own steps, never deeper than {@link maxStepDepth}, and not where it already is.
 */
export function canPlace(tasks: AggregatedTask[], id: string, place: TreePlace) {
  const source = locate(tasks, id)
  if (!source || place.index < 0) return false
  let siblings: TreeNode[]
  if (place.parentId === null) siblings = today(tasks)
  else {
    const parent = locate(tasks, place.parentId)
    if (!parent || subtreeIds(source.node).has(place.parentId)) return false
    if (parent.depth + 1 + heightOf(source.node) > maxStepDepth) return false
    siblings = childrenOf(parent.node)
  }
  if (place.index > siblings.length) return false
  return !(source.parentId === place.parentId && (place.index === source.index || place.index === source.index + 1))
}

function asStep(node: TreeNode, inheritedGoal?: string): Task {
  if (!('todaySubtasks' in node)) return inheritedGoal && !node.goalId ? { ...node, goalId: inheritedGoal } : node
  return {
    id: node.id, text: node.text, status: node.status, subtasks: node.todaySubtasks,
    ...(node.finish ? { finish: node.finish } : {}),
    ...((node.goalId ?? inheritedGoal) ? { goalId: node.goalId ?? inheritedGoal } : {}),
    ...(node.goalStepId ? { goalStepId: node.goalStepId } : {}),
  }
}

function asTask(node: TreeNode, inheritedGoal?: string): AggregatedTask {
  if ('todaySubtasks' in node) return node
  return {
    id: node.id, text: node.text, status: node.status, todaySubtasks: node.subtasks ?? [], otherSubtasks: [],
    ...(node.finish ? { finish: node.finish } : {}),
    ...((node.goalId ?? inheritedGoal) ? { goalId: node.goalId ?? inheritedGoal } : {}),
    ...(node.goalStepId ? { goalStepId: node.goalStepId } : {}),
  }
}

/** An open step reopens a finished parent, as adding a step does. */
function reopen<T extends TreeNode>(node: T, moved: TreeNode): T {
  if (!closed(node.status) || closed(moved.status)) return node
  return { ...node, status: 'partial', finish: node.finish ? { ...node.finish, reviewReady: false } : undefined }
}

/**
 * Moves `id` with all of its steps to `place`. Returns null when the move is
 * not allowed or would change nothing. Carried tasks keep their positions
 * after the day's tasks.
 */
export function placeTask(tasks: AggregatedTask[], id: string, place: TreePlace): AggregatedTask[] | null {
  if (!canPlace(tasks, id, place)) return null
  const source = locate(tasks, id)!
  // A step leaving its parent keeps the project it had through it.
  const inheritedGoal = source.path.map(ancestor => locate(tasks, ancestor)!.node.goalId).filter(Boolean).pop()
  const keepGoal = source.parentId !== place.parentId ? inheritedGoal : undefined
  const index = source.parentId === place.parentId && source.index < place.index ? place.index - 1 : place.index

  let roots = today(tasks)
  if (source.parentId === null) roots = roots.filter(task => task.id !== id)
  else {
    const rootId = source.path[0]
    const parentId = source.parentId
    roots = roots.map(task => task.id !== rootId ? task : {
      ...task,
      todaySubtasks: parentId === rootId
        ? task.todaySubtasks.filter(step => step.id !== id)
        : mapStep(task.todaySubtasks, parentId, parent => ({ ...parent, subtasks: parent.subtasks.filter(step => step.id !== id) })),
    })
  }

  if (place.parentId === null) {
    roots = [...roots.slice(0, index), asTask(source.node, keepGoal), ...roots.slice(index)]
  } else {
    const parentId = place.parentId
    const moved = asStep(source.node, keepGoal)
    const target = locate(roots, parentId)!
    const rootId = target.path[0] ?? parentId
    const insert = (list: Task[]) => [...list.slice(0, index), moved, ...list.slice(index)]
    roots = roots.map(task => {
      if (task.id !== rootId) return task
      if (task.id === parentId) return { ...reopen(task, moved), todaySubtasks: insert(task.todaySubtasks) }
      return {
        ...reopen(task, moved),
        todaySubtasks: mapStep(task.todaySubtasks, parentId, parent => ({ ...reopen(parent, moved), subtasks: insert(parent.subtasks) }), parent => reopen(parent, moved)),
      }
    })
  }
  return [...roots, ...tasks.filter(task => task.sourceDate)]
}

/**
 * The place for a drop into the gap between visible rows `aboveId` and
 * `belowId` at nesting `level`. One level deeper than the row above makes the
 * item that row's first visible step (its last step while its steps are
 * hidden); the row's own level or shallower places it right after that row,
 * or after its ancestor at `level`.
 */
export function dropPlace(tasks: AggregatedTask[], id: string, aboveId: string | undefined, belowId: string | undefined, level: number): TreePlace | null {
  let place: TreePlace | null = null
  const below = belowId ? locate(tasks, belowId) : null
  if (!aboveId) {
    if (level === 0) place = { parentId: null, index: below && below.parentId === null ? below.index : 0 }
  } else {
    const above = locate(tasks, aboveId)
    if (!above) return null
    if (level === above.depth + 1) {
      place = { parentId: above.node.id, index: below && below.parentId === above.node.id ? below.index : childrenOf(above.node).length }
    } else if (level >= 0 && level <= above.depth) {
      const anchor = level === above.depth ? above : locate(tasks, above.path[level])
      if (anchor) place = { parentId: anchor.parentId, index: anchor.index + 1 }
    }
  }
  return place && canPlace(tasks, id, place) ? place : null
}

/** Alt+Arrow Right: the last step of the item directly above it in its own list. */
export function indentPlace(tasks: AggregatedTask[], id: string): TreePlace | null {
  const source = locate(tasks, id)
  if (!source || source.index === 0) return null
  const siblings: TreeNode[] = source.parentId === null ? today(tasks) : childrenOf(locate(tasks, source.parentId)!.node)
  const above = siblings.slice(0, source.index).reverse().find(node => !skippedRoutine(node))
  if (!above) return null
  const place = { parentId: above.id, index: childrenOf(above).length }
  return canPlace(tasks, id, place) ? place : null
}

/** Alt+Arrow Left: up one level, right after its former parent. */
export function outdentPlace(tasks: AggregatedTask[], id: string): TreePlace | null {
  const source = locate(tasks, id)
  if (!source || source.parentId === null) return null
  const parent = locate(tasks, source.parentId)!
  const place = { parentId: parent.parentId, index: parent.index + 1 }
  return canPlace(tasks, id, place) ? place : null
}
