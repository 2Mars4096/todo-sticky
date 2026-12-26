const assert = require('node:assert/strict')
const path = require('node:path')
const load = require('../helpers/load-typescript.cjs')
const { placeTask, canPlace, dropPlace, indentPlace, outdentPlace, locate, heightOf, mapStep, stepPath, maxStepDepth } = load(path.join(__dirname, '../../web/src/taskNesting.ts'))
const { deleteWithUndo, restoreTaskChange } = load(path.join(__dirname, '../../web/src/taskHistory.ts'))
const { formatChecklist, checklistHtml } = load(path.join(__dirname, '../../web/src/taskTransfer.ts'))

const step = (id, text, status = 'todo', subtasks = []) => ({ id, text, status, subtasks })
const task = (id, text, steps = [], extra = {}) => ({ id, text, status: 'todo', todaySubtasks: steps, otherSubtasks: [], ...extra })
const plain = value => JSON.parse(JSON.stringify(value))
const ids = list => plain(list.map(item => item.id))

const day = [
  task('a', 'Call the venue', [step('a1', 'Confirm date'), step('a2', 'Ask about projector', 'todo', [step('a2x', 'Check HDMI', 'todo', [step('a2xy', 'Find adapter')])])]),
  task('b', 'Draft agenda'),
  task('c', 'Book travel', [], { status: 'done' }),
  task('old', 'Carried', [step('a1', 'Same id on an earlier day')], { sourceDate: '2026-11-30' }),
]

// Locating works at every depth, on this day only.
assert.deepEqual(plain(locate(day, 'a2xy')).path, ['a', 'a2', 'a2x'])
assert.equal(locate(day, 'a2xy').depth, 3)
assert.equal(locate(day, 'old'), null, 'carried tasks never change parents')
assert.equal(heightOf(day[0]), 3)
assert.deepEqual(ids(stepPath(day[0].todaySubtasks, 'a2xy')), ['a2', 'a2x', 'a2xy'])
assert.equal(plain(mapStep(day[0].todaySubtasks, 'a2xy', s => ({ ...s, text: 'Edited' })))[1].subtasks[0].subtasks[0].text, 'Edited')
assert.equal(mapStep(day[0].todaySubtasks, 'missing', s => s), day[0].todaySubtasks, 'unchanged trees keep their identity')

// A task becomes the last step of another task, keeping its fields.
let next = plain(placeTask(day, 'b', { parentId: 'a', index: 2 }))
assert.deepEqual(ids(next), ['a', 'c', 'old'])
assert.deepEqual(ids(next[0].todaySubtasks), ['a1', 'a2', 'b'])
assert.equal(day[1].id, 'b', 'the input list is never mutated')

// A task with steps keeps them when it becomes a step.
next = plain(placeTask(day, 'a', { parentId: 'b', index: 0 }))
assert.deepEqual(ids(next), ['b', 'c', 'old'])
assert.deepEqual(ids(next[0].todaySubtasks[0].subtasks), ['a1', 'a2'])
assert.deepEqual(ids(next[0].todaySubtasks[0].subtasks[1].subtasks[0].subtasks), ['a2xy'])

// A deep step moves into another task's steps with its own steps.
next = plain(placeTask(day, 'a2x', { parentId: 'b', index: 0 }))
assert.deepEqual(ids(next[0].todaySubtasks[1].subtasks), [])
assert.deepEqual(ids(next[1].todaySubtasks), ['a2x'])
assert.deepEqual(ids(next[1].todaySubtasks[0].subtasks), ['a2xy'])

// A deep step moves up to the day's tasks; the list keeps its order.
next = plain(placeTask(day, 'a2xy', { parentId: null, index: 1 }))
assert.deepEqual(ids(next), ['a', 'a2xy', 'b', 'c', 'old'])
assert.deepEqual(next[1].todaySubtasks, [])
assert.deepEqual(next[1].otherSubtasks, [])

// Reorder within the same list counts the index before the move.
next = plain(placeTask(day, 'a', { parentId: null, index: 3 }))
assert.deepEqual(ids(next), ['b', 'c', 'a', 'old'])
next = plain(placeTask(day, 'a1', { parentId: 'a', index: 2 }))
assert.deepEqual(ids(next[0].todaySubtasks), ['a2', 'a1'])

// An open step reopens finished parents at every level.
const finished = [task('done', 'Done', [step('d1', 'Done step', 'done', [])], { status: 'done', finish: { doneWhen: 'x', reviewReady: true } }), task('open', 'Open')]
next = plain(placeTask(finished, 'open', { parentId: 'd1', index: 0 }))
assert.equal(next[0].status, 'partial')
assert.equal(next[0].finish.reviewReady, false)
assert.equal(next[0].todaySubtasks[0].status, 'partial')

// Project links survive leaving a parent.
const linked = [task('g', 'Project task', [step('g1', 'Linked step', 'todo', [step('g2', 'Deeper')])], { goalId: 'goal-1' }), task('h', 'Other')]
assert.equal(plain(placeTask(linked, 'g1', { parentId: null, index: 1 }))[1].goalId, 'goal-1', 'a lifted step keeps its project')
assert.equal(plain(placeTask(linked, 'g2', { parentId: 'h', index: 0 }))[1].todaySubtasks[0].goalId, 'goal-1')

// Refusals: own subtree, unknown ids, carried tasks, unchanged places, the 12-level limit.
assert.equal(placeTask(day, 'a', { parentId: 'a2x', index: 0 }), null, 'never into its own steps')
assert.equal(placeTask(day, 'a', { parentId: 'a', index: 0 }), null)
assert.equal(placeTask(day, 'missing', { parentId: 'a', index: 0 }), null)
assert.equal(placeTask(day, 'old', { parentId: 'a', index: 0 }), null)
assert.equal(placeTask(day, 'b', { parentId: 'old', index: 0 }), null)
assert.equal(placeTask(day, 'b', { parentId: null, index: 1 }), null, 'its own place changes nothing')
assert.equal(placeTask(day, 'b', { parentId: null, index: 2 }), null)
assert.equal(canPlace(day, 'b', { parentId: 'a', index: 9 }), false)
let chain = step('l12', 'Level 12')
for (let level = 11; level >= 1; level--) chain = step(`l${level}`, `Level ${level}`, 'todo', [chain])
const deep = [task('root', 'Root', [chain]), task('pair', 'Has a step', [step('p1', 'Child')])]
assert.equal(locate(deep, 'l12').depth, maxStepDepth)
assert.equal(canPlace(deep, 'pair', { parentId: 'l10', index: 0 }), true, '11 + 1 levels fit')
assert.equal(canPlace(deep, 'pair', { parentId: 'l11', index: 0 }), false, 'its step would reach level 13')
assert.equal(canPlace(deep, 'p1', { parentId: 'l12', index: 0 }), false)

// Drop places from the rows around the gap and the projected level.
// Visible rows: a, a1, a2, a2x, a2xy, b, c
assert.deepEqual(plain(dropPlace(day, 'b', 'a2xy', 'b', 4)), { parentId: 'a2xy', index: 0 }, 'one deeper than the row above')
assert.deepEqual(plain(dropPlace(day, 'b', 'a2xy', 'b', 2)), { parentId: 'a2', index: 1 }, 'after the ancestor at that level')
assert.deepEqual(plain(dropPlace(day, 'b', 'a1', 'a2', 1)), { parentId: 'a', index: 1 })
assert.deepEqual(plain(dropPlace(day, 'c', 'a', 'a1', 1)), { parentId: 'a', index: 0 }, 'first visible step')
assert.deepEqual(plain(dropPlace(day, 'c', 'a', 'b', 1)), { parentId: 'a', index: 2 }, 'last step while steps are folded')
assert.deepEqual(plain(dropPlace(day, 'c', undefined, 'a', 0)), { parentId: null, index: 0 })
assert.equal(dropPlace(day, 'c', undefined, 'a', 1), null)
assert.equal(dropPlace(day, 'b', 'a2xy', 'c', 0), null, 'where it already is')

// Keyboard levels: indent under the item above in its own list, outdent after the parent.
assert.deepEqual(plain(indentPlace(day, 'a2')), { parentId: 'a1', index: 0 })
assert.equal(indentPlace(day, 'a1'), null)
assert.deepEqual(plain(indentPlace(day, 'b')), { parentId: 'a', index: 2 })
assert.deepEqual(plain(outdentPlace(day, 'a2x')), { parentId: 'a', index: 2 })
assert.deepEqual(plain(outdentPlace(day, 'a1')), { parentId: null, index: 1 })
assert.equal(outdentPlace(day, 'a'), null)

// Deleting a deep step restores it under its own parent and position.
const change = deleteWithUndo(day, '2026-12-01', 'a', 'a2x')
assert.deepEqual(plain(change.tasks)[0].todaySubtasks[1].subtasks, [])
const restored = plain(restoreTaskChange(change.tasks, change.undo))
assert.deepEqual(restored, plain(day))
assert.equal(restoreTaskChange(restored, change.undo).length, restored.length)
assert.deepEqual(plain(restoreTaskChange(restored, change.undo)), restored, 'never duplicated')

// One Undo reverses a move while the day is as the move left it; later edits win.
const moved = placeTask(day, 'a2x', { parentId: 'b', index: 0 })
const undo = { kind: 'structure', date: '2026-12-01', label: 'Step moved', before: day.filter(t => !t.sourceDate), after: moved.filter(t => !t.sourceDate) }
assert.deepEqual(plain(restoreTaskChange(moved, undo)), plain(day))
const edited = moved.map(t => t.id === 'c' ? { ...t, text: 'Edited later' } : t)
assert.equal(restoreTaskChange(edited, undo), edited)

// Checklist copy: two-space nesting with importable status marks.
assert.equal(formatChecklist([{ text: 'Call the venue', status: 'partial', subtasks: [
  { text: 'Confirm date', status: 'done', subtasks: [] },
  { text: 'Ask about\nthe projector', status: 'todo', subtasks: [{ text: 'Check HDMI', status: 'stopped' }] },
] }]), '- [~] Call the venue\n  - [x] Confirm date\n  - [ ] Ask about\n    the projector\n    - [-] Check HDMI')
assert.equal(checklistHtml([{ text: 'A <b>', status: 'done', subtasks: [] }]), '<ul><li>☑ A &lt;b&gt;</li></ul>')
console.log('Passed tree move, drop place, 12-level and own-subtree refusal, keyboard level, deep delete undo and checklist copy checks')
