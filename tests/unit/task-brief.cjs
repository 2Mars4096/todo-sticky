const assert = require('node:assert/strict')
const load = require('../helpers/load-typescript.cjs')
const cache = new Map()
const brief = load('web/src/taskBrief.ts', {}, {}, cache)
const { formatAgentPrompt } = load('web/src/taskTransfer.ts', {}, {}, cache)
const { carriedTasks, moveCarriedToToday, flattenTasks } = load('web/src/taskRollover.ts', {}, {}, cache)
const { mergeSyncPayload, canonical } = load('web/src/syncMerge.ts', {}, {}, cache)
const { restoreTaskChange } = load('web/src/taskHistory.ts', { './api': { api: {} } }, {}, cache)
const same = (a, b, message) => assert.equal(canonical(a), canonical(b), message)

// Ready check: the first missing item, in the fixed order.
const tasks = [
  { id: 'a', text: 'Collect the signed release form from legal before Friday afternoon please', status: 'partial' },
  { id: 'b', text: 'Done thing', status: 'done' },
  { id: 'c#2026-12-19', originalId: 'c', text: 'Carried', status: 'todo' },
]
const resolve = brief.taskResolver(tasks)
const full = { doneWhen: 'Signed off', brief: { deliverable: 'Build', inputs: [{ id: 'i1', text: 'Key', done: true }], dependsOn: ['b', 'gone'] } }
assert.equal(brief.briefReadiness(full, true, resolve), null, 'Done and unresolved dependencies count as finished')
assert.equal(brief.briefReadiness(full, false, resolve).label, 'Choose a destination')
assert.equal(brief.briefReadiness({ doneWhen: 'x' }, true, resolve).label, 'Add a deliverable')
assert.equal(brief.briefReadiness({ doneWhen: '  ', brief: { deliverable: 'Build' } }, true, resolve).label, "Add when it's done")
assert.equal(brief.briefReadiness(undefined, true, resolve).item, 'deliverable')
const inputs = n => ({ ...full, brief: { ...full.brief, inputs: Array.from({ length: n }, (_, i) => ({ id: 'x' + i, text: 'T' + i, done: false })) } })
assert.equal(brief.briefReadiness(inputs(1), true, resolve).label, '1 input still open')
assert.equal(brief.briefReadiness(inputs(3), true, resolve).label, '3 inputs still open')
const waiting = brief.briefReadiness({ ...full, brief: { ...full.brief, dependsOn: ['b', 'a', 'c'] } }, true, resolve)
assert.equal(waiting.item, 'dependencies')
assert.equal(waiting.label, 'Waiting on Collect the signed release form from le…', 'The first unfinished task, ellipsized')
assert.equal(brief.briefReadiness({ ...full, brief: { ...full.brief, dependsOn: ['c'] } }, true, resolve).label, 'Waiting on Carried', 'Carried rows resolve by their stored id')
assert.equal(brief.shortTaskText('One\nTwo'), 'One')
assert.equal(brief.hasBrief(undefined), false)
assert.equal(brief.hasBrief({ doneWhen: 'Only done when' }), false, 'Done when alone is not a brief')
assert.equal(brief.hasBrief({ brief: { dependsOn: ['a'] } }), true)
assert.equal(brief.hasBrief({ brief: { outcome: ' ' } }), false)

// Storage: empty fields omitted, empty brief removed, unknown keys kept.
same(brief.cleanBrief({ outcome: ' ', deliverable: ' D ', inputs: [{ id: 'i', text: ' ', done: false }], dependsOn: ['a', 'a', ''], future: 1 }),
  { future: 1, deliverable: 'D', dependsOn: ['a'] })
assert.equal(brief.cleanBrief({ outcome: '', inputs: [], dependsOn: [] }), undefined)
const kept = brief.patchFinish({ doneWhen: 'X', later: { keep: true }, brief: { outcome: 'O', future: 'f' } }, { brief: { outcome: '', future: 'f' } }, '2026-12-20T00:00:00.000Z')
same(kept, { doneWhen: 'X', later: { keep: true }, brief: { future: 'f' } })
const emptied = brief.patchFinish({ doneWhen: 'X', brief: { outcome: 'O' } }, { brief: { outcome: '' } })
assert.equal('brief' in emptied, false, 'An empty brief is removed')
const deadline = brief.patchFinish({ by: '2026-12-20', brief: { deliverable: 'D' }, unknown: 1 }, { by: '2026-12-22' }, '2026-12-20T01:00:00.000Z')
same(deadline.brief, { deliverable: 'D' }, 'Deadline edits keep the brief')
assert.equal(deadline.unknown, 1)
assert.equal(deadline.by, '2026-12-22')
const reviewed = brief.patchFinish({ doneWhen: 'X', brief: { deliverable: 'D' } }, { reviewReady: true })
same(reviewed.brief, { deliverable: 'D' }, 'Review-ready keeps the brief')

// Snapshot sent with dispatches and assignments.
assert.equal(brief.briefSnapshot(undefined), undefined)
same(brief.briefSnapshot({ doneWhen: ' W ', brief: { outcome: 'O', inputs: [{ id: 'i', text: 'T', done: true }], dependsOn: ['a'], future: 1 } }),
  { outcome: 'O', doneWhen: 'W', inputs: [{ text: 'T', done: true }], dependsOn: ['a'] })

// Draft parsing: usable fields only, nothing usable is an error.
same(brief.parseBriefDraft({ brief: { outcome: ' O ', deliverable: 'x'.repeat(501), doneWhen: 'W', inputs: ['A', { text: 'A' }, 'B', '', 'y'.repeat(301)] }, subtasks: [] }),
  { outcome: 'O', doneWhen: 'W', inputs: ['A', 'B'] })
same(brief.parseBriefDraft({ deliverable: 'D', inputs: Array.from({ length: 12 }, (_, i) => 'I' + i) }).inputs.length, 8)
same(brief.parseBriefDraft({ finishSuggestion: 'Shared done when', brief: { outcome: 'O' }, subtasks: [] }), { outcome: 'O', doneWhen: 'Shared done when' }, 'The shared agent reply shape')
assert.throws(() => brief.parseBriefDraft({ brief: { outcome: '' } }), /no usable proposal/)
assert.throws(() => brief.parseBriefDraft('text'), /no usable proposal/)
assert.throws(() => brief.parseBriefDraft(null), /no usable proposal/)

// Fill-empty-only: typed values win, busy fields are left alone, and Undo takes back only what stayed.
let n = 0
const id = () => 'new' + ++n
const draft = { outcome: 'Drafted O', deliverable: 'Drafted D', doneWhen: 'Drafted W', inputs: ['A', 'B'] }
const typed = { doneWhen: 'Mine', brief: { deliverable: 'My D', future: 2 }, keep: 3 }
const result = brief.fillEmptyBrief(typed, draft, id)
same(result.finish, { doneWhen: 'Mine', keep: 3, brief: { deliverable: 'My D', future: 2, outcome: 'Drafted O', inputs: [{ id: 'new1', text: 'A', done: false }, { id: 'new2', text: 'B', done: false }] } })
same(Object.keys(result.filled).sort(), ['inputs', 'outcome'])
const busy = brief.fillEmptyBrief(undefined, draft, id, new Set(['outcome', 'doneWhen']))
same(Object.keys(busy.filled).sort(), ['deliverable', 'inputs'])
assert.equal(brief.fillEmptyBrief({ doneWhen: 'W', brief: { outcome: 'O', deliverable: 'D', inputs: [{ id: 'i', text: 'T', done: false }] } }, draft, id), null, 'Nothing empty: no change')
const edited = { ...result.finish, brief: { ...result.finish.brief, outcome: 'Edited after the draft' } }
same(brief.undoBriefDraft(edited, result.filled), { doneWhen: 'Mine', keep: 3, brief: { deliverable: 'My D', future: 2, outcome: 'Edited after the draft' } })
same(brief.undoBriefDraft(result.finish, result.filled), typed, 'Undo restores the finish exactly')
const allDrafted = brief.fillEmptyBrief(undefined, draft, id)
same(brief.undoBriefDraft(allDrafted.finish, allDrafted.filled), {}, 'Undoing a whole draft leaves no brief behind')

// Mocked provider path: the reply App receives is parsed, then only empty fields fill.
const provider = async request => { assert.equal(request.draftBrief, true); assert.match(request.taskText, /Meeting evidence:\n> Ship it Friday/); return { brief: { deliverable: 'Release build', doneWhen: 'Ignored, typed already' }, subtasks: [] } }
const context = brief.briefDraftContext({ text: 'Ship', finish: { doneWhen: 'Typed', by: '2026-12-22', brief: { outcome: 'O', inputs: [{ id: 'i', text: 'Key', done: true }] } }, steps: [{ text: 'Build', status: 'done' }] }, ['Ship it Friday', ' '])
assert.equal(context, 'Task: Ship\nSteps:\n- [done] Build\nOutcome: O\nDone when: Typed\nDue: 2026-12-22\nInputs:\n- [have] Key\nMeeting evidence:\n> Ship it Friday')
assert.ok(brief.briefDraftContext({ text: 'x'.repeat(9000), steps: [] }).length <= 8000)
;(async () => {
  const reply = await provider({ taskText: context, existingSubtasks: [], draftBrief: true })
  const filled = brief.fillEmptyBrief({ doneWhen: 'Typed' }, brief.parseBriefDraft(reply), id)
  same(filled.finish, { doneWhen: 'Typed', brief: { deliverable: 'Release build' } })

  // Carry-forward, rollover and move keep the brief and unknown keys.
  const finish = { doneWhen: 'W', brief: { deliverable: 'D', inputs: [{ id: 'i', text: 'T', done: false }], future: 1 }, unknownKey: 'u' }
  const dates = [{ date: '2026-12-18', tasks: [{ id: 'old', text: 'Old', status: 'todo', subtasks: [], finish }] }, { date: '2026-12-20', tasks: [] }]
  const carried = carriedTasks(dates, '2026-12-20')
  same(carried[0].finish, finish, 'Carry-forward keeps the whole finish')
  same(flattenTasks(carried)[0].finish, finish, 'Rollover keeps the whole finish')
  const moved = moveCarriedToToday(carried, carried[0].id, () => 'fresh')
  same(moved.find(task => !task.sourceDate).finish, finish, 'Moving to today keeps the whole finish')

  // Sync merge: one side edits the brief, the other the deadline; both survive with unknown keys.
  const ancestor = { tasks: [{ id: 't', text: 'T', status: 'todo', subtasks: [], finish }] }
  const local = { tasks: [{ id: 't', text: 'T', status: 'todo', subtasks: [], finish: { ...finish, brief: { ...finish.brief, outcome: 'Local' } } }] }
  const cloud = { tasks: [{ id: 't', text: 'T', status: 'todo', subtasks: [], finish: { ...finish, by: '2026-12-24' } }] }
  const merged = mergeSyncPayload('sections/2026-12-20', ancestor, local, cloud, true)
  assert.equal(merged.issues.length, 0)
  const mergedFinish = (merged.payload.tasks ?? merged.payload)[0].finish
  assert.equal(mergedFinish.brief.outcome, 'Local')
  assert.equal(mergedFinish.brief.future, 1)
  assert.equal(mergedFinish.by, '2026-12-24')
  assert.equal(mergedFinish.unknownKey, 'u')

  // Undo of a draft goes through the shared task history and leaves other tasks alone.
  const before = [{ id: 't', text: 'T', status: 'todo', subtasks: [], finish: allDrafted.finish }, { id: 'u', text: 'U', status: 'todo', subtasks: [], finish }]
  const restored = restoreTaskChange(before, { kind: 'brief', date: '2026-12-20', label: 'Brief drafted', taskId: 't', filled: allDrafted.filled })
  same(restored[0].finish, {}, 'Draft undo empties what it filled')
  same(restored[1].finish, finish)

  // The copied agent prompt carries the brief.
  const prompt = formatAgentPrompt({ text: 'Ship', subtasks: [], finish: { doneWhen: 'W', brief: { outcome: 'O', deliverable: 'D', inputs: [{ id: 'i', text: 'Key', done: true }, { id: 'j', text: 'Notes', done: false }] } } })
  assert.match(prompt, /Objective\nShip\nOutcome: O\nDeliverable: D\nDone when: W\n\nInputs\n- \[x\] Key\n- \[ \] Notes\n/)
  assert.doesNotMatch(formatAgentPrompt({ text: 'Ship', subtasks: [] }), /Inputs|Deliverable/)
  console.log('Passed brief storage, ready check, draft fill and carry-through checks')
})().catch(error => { console.error(error); process.exit(1) })
