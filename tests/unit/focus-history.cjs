const assert = require('node:assert/strict')
const load = require('../helpers/load-typescript.cjs')
const { focusTask, resumedSession, focusedTime, syncMission } = load('web/src/focusHistory.ts')

const goals = [{ id: 'research', plan: [{ id: 'step' }] }]
const task = { id: 'today:step', originalId: 'step', text: 'Draft', todaySubtasks: [
  { id: 'sub', text: 'Check', subtasks: [{ id: 'deep', text: 'Edit', goalId: 'other', subtasks: [] }] },
] }
assert.equal(focusTask([task], goals, 'sub').goalId, 'research')
assert.equal(focusTask([task], goals, 'deep').goalId, 'other')
assert.equal(focusTask([task], goals, 'gone'), undefined)

const session = { startedAt: 1000, endsAt: 61000, pausedAt: 6000, goalId: 'research' }
assert.equal(focusedTime(session, 20000), 5000, 'Finish while paused')
const resumed = JSON.parse(JSON.stringify(resumedSession(session, 20000)))
assert.equal(focusedTime(resumed, 30000), 15000, 'Resume and reload exclude paused time')
assert.equal(resumed.goalId, 'research')
assert.equal(focusedTime(resumed, 120000), 60000, 'Late wake caps at timer end')
assert.equal(focusedTime(resumed, 1), 0, 'Clock moved back')
const wire = { id: 'run', durationMinutes: 1, taskId: 'sub' }
assert.deepEqual({ ...syncMission({ ...wire, focusedMs: 15000, goalId: 'research' }) }, wire)
assert.deepEqual({ ...syncMission(wire) }, wire)
