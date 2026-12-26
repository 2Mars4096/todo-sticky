const assert = require('node:assert/strict')
const load = require('../helpers/load-typescript.cjs')
const loaded = load('web/src/aiStream.ts')
// Arrays from the loader's own context are copied so they compare structurally.
const partialSteps = text => [...loaded.partialSteps(text)]

assert.deepEqual(partialSteps('{"subtasks":[{"text":"One"},{"text":"Tw'), ['One'])
assert.deepEqual(partialSteps('{"finishSuggestion":"x","subtasks":['), [])
assert.deepEqual(partialSteps('{"subtasks":[{"text":"Say \\"hi\\"","estimatedMinutes":5}'), ['Say "hi"'])
assert.deepEqual(partialSteps('{"text":"Not a step","subtasks":[]}'), [], 'text before subtasks is not a step')
assert.deepEqual(partialSteps('no json yet'), [])
assert.equal(partialSteps('{"subtasks":[' + Array.from({ length: 12 }, (_, i) => `{"text":"S${i}"}`).join(',')).length, 8)
const partialObjects = (text, key) => JSON.parse(JSON.stringify(loaded.partialObjects(text, key)))
assert.deepEqual(partialObjects('{"plan":"x","schedule":[{"time":"09:00","action":"Say {hi}"},{"time":"10', 'schedule'), [{ time: '09:00', action: 'Say {hi}' }])
assert.deepEqual(partialObjects('{"plan":"not yet', 'schedule'), [])
console.log('Passed streamed step and plan-block parsing: finished items only, escapes, at most eight steps')
