const assert = require('node:assert/strict')
const path = require('node:path')
const load = require('./helpers/load-typescript.cjs')
const { nestUnder, moveOut, canNestUnder, previousDayTask } = load(path.join(__dirname, '../web/src/taskNesting.ts'))
const { formatChecklist, checklistHtml } = load(path.join(__dirname, '../web/src/taskTransfer.ts'))

const step = (id, text, status = 'todo', subtasks = []) => ({ id, text, status, subtasks })
const task = (id, text, steps = [], extra = {}) => ({ id, text, status: 'todo', todaySubtasks: steps, otherSubtasks: [], ...extra })
const plain = value => JSON.parse(JSON.stringify(value))
const ids = list => list.map(item => item.id)

const day = [
  task('a', 'Call the venue', [step('a1', 'Confirm date'), step('a2', 'Ask about projector', 'todo', [step('a2x', 'Check HDMI')])]),
  task('b', 'Draft agenda'),
  task('c', 'Book travel', [], { status: 'done' }),
  task('old', 'Carried', [], { sourceDate: '2026-11-30' }),
]

// A task without steps becomes the last step of another task, keeping its fields.
let next = plain(nestUnder(day, { kind: 'task', id: 'b' }, 'a'))
assert.deepEqual(ids(next), ['a', 'c', 'old'])
assert.deepEqual(ids(next[0].todaySubtasks), ['a1', 'a2', 'b'])
assert.equal(next[0].todaySubtasks[2].text, 'Draft agenda')
assert.equal(day[1].id, 'b', 'the input list is never mutated')

// A step moves to another task with its own nested steps.
next = plain(nestUnder(day, { kind: 'subtask', id: 'a2', parentId: 'a' }, 'b'))
assert.deepEqual(ids(next[0].todaySubtasks), ['a1'])
assert.deepEqual(ids(next[1].todaySubtasks), ['a2'])
assert.deepEqual(ids(next[1].todaySubtasks[0].subtasks), ['a2x'])

// An open step reopens a finished task.
next = plain(nestUnder(day, { kind: 'subtask', id: 'a1', parentId: 'a' }, 'c'))
assert.equal(next[2].status, 'partial')

// Refusals: self, own parent, carried tasks, tasks that already have steps, unknown ids.
assert.equal(nestUnder(day, { kind: 'task', id: 'a' }, 'a'), null)
assert.equal(nestUnder(day, { kind: 'subtask', id: 'a1', parentId: 'a' }, 'a'), null)
assert.equal(nestUnder(day, { kind: 'task', id: 'old' }, 'a'), null)
assert.equal(nestUnder(day, { kind: 'task', id: 'b' }, 'old'), null)
assert.equal(nestUnder(day, { kind: 'task', id: 'a' }, 'b'), null, 'a task with steps keeps them visible')
assert.equal(nestUnder(day, { kind: 'subtask', id: 'missing', parentId: 'a' }, 'b'), null)
assert.equal(canNestUnder(day, { kind: 'task', id: 'b' }, 'c'), true)

// Moving out keeps nested steps and lands after the former parent, or beside a chosen task.
next = plain(moveOut(day, 'a', 'a2'))
assert.deepEqual(ids(next), ['a', 'a2', 'b', 'c', 'old'])
assert.deepEqual(ids(next[1].todaySubtasks), ['a2x'])
assert.deepEqual(ids(next[0].todaySubtasks), ['a1'])
next = plain(moveOut(day, 'a', 'a1', { id: 'c', position: 'before' }))
assert.deepEqual(ids(next), ['a', 'b', 'a1', 'c', 'old'])
const linked = [task('g', 'Project task', [step('g1', 'Linked step')], { goalId: 'goal-1' })]
assert.equal(plain(moveOut(linked, 'g', 'g1'))[1].goalId, 'goal-1', 'a lifted step keeps its project')
assert.equal(moveOut(day, 'b', 'a1'), null)

// Nothing is lost across a round trip.
const round = plain(moveOut(nestUnder(day, { kind: 'task', id: 'b' }, 'a'), 'a', 'b', { id: 'c', position: 'before' }))
assert.deepEqual(ids(round), ['a', 'b', 'c', 'old'])
assert.deepEqual(ids(round[0].todaySubtasks), ['a1', 'a2'])
assert.equal(previousDayTask(day, 'b'), 'a')
assert.equal(previousDayTask(day, 'a'), undefined)
assert.equal(previousDayTask(day, 'old'), undefined)

// Checklist copy: two-space nesting with importable status marks.
assert.equal(formatChecklist([{ text: 'Call the venue', status: 'partial', subtasks: [
  { text: 'Confirm date', status: 'done', subtasks: [] },
  { text: 'Ask about\nthe projector', status: 'todo', subtasks: [{ text: 'Check HDMI', status: 'stopped' }] },
] }]), '- [~] Call the venue\n  - [x] Confirm date\n  - [ ] Ask about\n    the projector\n    - [-] Check HDMI')
assert.equal(checklistHtml([{ text: 'A <b>', status: 'done', subtasks: [] }]), '<ul><li>☑ A &lt;b&gt;</li></ul>')
console.log('Passed task nesting, move-out, refusal, round-trip and checklist copy checks')
