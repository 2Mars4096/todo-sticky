// Meeting follow-ups by project (plan 32, 1-1): grouping rule shared with the host's push, and the saved copy keeps `project`.
const assert = require('node:assert/strict')
const loadTypeScript = require('../helpers/load-typescript.cjs')

const storage = new Map()
const localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) }
const followups = loadTypeScript('web/src/meetingFollowups.ts', {}, { localStorage })
// Values made inside the module's context compare by content.
const plain = value => JSON.parse(JSON.stringify(value ?? null))
const review = (meeting_id, sequence, extra = {}) =>
  ({ sequence, meeting_id, analysis_id: meeting_id + '-a', title: meeting_id, indices: [0], count: 1, reviewed_at: '2026-12-0' + (sequence % 9 + 1) + 'T10:00:00Z', ...extra })

{
  assert.equal(followups.projectKey('  Apollo \t Launch '), 'apollo launch')
  assert.equal(followups.projectKey(''), '')
  assert.equal(followups.projectKey(undefined), '')
  assert.equal(followups.projectKey(7), '')
  console.log('PASS project keys ignore case and repeated spaces; missing or blank is no project')
}

{
  const reviews = [
    review('m1', 9, { project: 'apollo  launch' }),
    review('m2', 8),
    review('m3', 7, { project: 'Apollo Launch' }),
    review('m4', 6, { project: '' }),
    review('m5', 5, { project: '华东 项目' }),
    review('m6', 4, { project: '华东  项目' }),
  ]
  const { groups, loose } = followups.groupByProject(reviews, r => r)
  assert.deepEqual(plain(groups.map(g => [g.key, g.label, g.items.map(r => r.meeting_id)])),
    [['apollo launch', 'apollo launch', ['m1', 'm3']], ['华东 项目', '华东 项目', ['m5', 'm6']]])
  assert.deepEqual(plain(loose.map(r => r.meeting_id)), ['m2', 'm4'], 'without a project: on their own, after the groups, in list order')
  // The label is the one written on the newest review, even when an older one is listed first.
  const swapped = followups.groupByProject([review('m3', 7, { project: 'Apollo Launch' }), review('m1', 9, { project: 'apollo  launch' })], r => r)
  assert.equal(swapped.groups[0].label, 'apollo launch')
  assert.deepEqual(plain(followups.groupByProject([review('a', 1), review('b', 2)], r => r).groups), [], 'an older host: no groups')
  console.log('PASS reviews group by project as the host push does, labelled as on the newest review')
}

{
  const owner = 'fixture'
  const copy = { ...followups.emptyCopy(), head: 9, reviews: [review('m1', 9, { project: 'Apollo Launch' }), review('m2', 8), review('m3', 7, { project: '' }), review('m4', 6, { project: 42 })] }
  assert.equal(followups.saveCopy(owner, copy), true)
  const { copy: read, found } = followups.readCopy(owner)
  assert.equal(found, true)
  assert.deepEqual([...read.reviews.map(r => r.project)], ['Apollo Launch', undefined, '', undefined])
  assert.equal('project' in read.reviews[1], false, 'a review from an older host stays without the field')
  assert.deepEqual(plain(followups.groupByProject(read.reviews, r => r).groups.map(g => g.items.map(r => r.meeting_id))), [['m1']])
  console.log('PASS the saved copy keeps each review\'s project and drops a malformed one')
}
