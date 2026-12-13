const assert = require('node:assert/strict')
const load = require('./helpers/load-typescript.cjs')
const loaded = load('src/aiStream.ts')
// Arrays from the loader's own context are copied so they compare structurally.
const partialSteps = text => [...loaded.partialSteps(text)]

assert.deepEqual(partialSteps('{"subtasks":[{"text":"One"},{"text":"Tw'), ['One'])
assert.deepEqual(partialSteps('{"finishSuggestion":"x","subtasks":['), [])
assert.deepEqual(partialSteps('{"subtasks":[{"text":"Say \\"hi\\"","estimatedMinutes":5}'), ['Say "hi"'])
assert.deepEqual(partialSteps('{"text":"Not a step","subtasks":[]}'), [], 'text before subtasks is not a step')
assert.deepEqual(partialSteps('no json yet'), [])
assert.equal(partialSteps('{"subtasks":[' + Array.from({ length: 12 }, (_, i) => `{"text":"S${i}"}`).join(',')).length, 8)
console.log('Passed streamed step parsing: finished steps only, escapes, at most eight')
