// Regenerate never repeats an album already suggested, and earlier batches stay readable.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const load = require('../helpers/load-typescript.cjs')

for (const file of ['albumCuration.ts', 'components/AlbumRecommendations.tsx']) {
  assert.equal(fs.readFileSync(`plugin/src/${file}`, 'utf8'), fs.readFileSync(`web/src/${file}`, 'utf8'), `${file} matches in web and plugin`)
}
const { curateAlbumResults, requestNewAlbums, shownAlbums, readAlbumHistory, saveAlbumBatch } = load('web/src/albumCuration.ts')
const plain = value => JSON.parse(JSON.stringify(value))
const album = (artist, title) => ({ artist, title, fit: 'Sparse piano', bestFor: 'Quiet focus' })
const batch = (n, albums) => ({ id: `b${n}`, at: new Date(Date.UTC(2026, 11, 1, 0, n)).toISOString(), date: '2026-12-01', tasks: ['Read'], summary: '', albums })
const storage = () => { const data = {}; return { data, getItem: key => data[key] ?? null, setItem(key, value) { data[key] = value } } }

// Editions of one album are the same album; similar titles are not.
const shown = [album('The Necks', 'Drive By'), album('Nils Frahm', 'All Melody')]
const kept = titles => plain(curateAlbumResults(titles.map(([artist, title]) => album(artist, title)), shown)).map(item => item.title)
assert.deepEqual(kept([['Necks', 'drive  by (2011 Remaster)']]), [])
assert.deepEqual(kept([['Nils Frahm', 'All Melody - Deluxe Edition']]), [])
assert.deepEqual(kept([['Nils Frahm', 'All Melody [Expanded Edition]']]), [])
assert.deepEqual(kept([['Nils Frahm', 'All Encores'], ['The Necks', 'Drive By Night']]), ['All Encores', 'Drive By Night'])
assert.deepEqual(kept([['Artist', '(Deluxe Edition)']]), ['(Deluxe Edition)'])

;(async () => {
  // The first request carries no exclusions; later ones name every album and say so.
  const requests = []
  const replies = [[album('A', 'One')], [album('A', 'One')], [album('B', 'Two')]]
  const ask = history => requestNewAlbums(async request => { requests.push(request); return { summary: 'Quiet', albums: replies.shift() ?? [album('A', 'One')] } }, history)
  assert.equal((await ask([])).albums[0].title, 'One')
  assert.doesNotMatch(requests[0].curation, /already been given/)
  // Only repeats came back, so it asked once more.
  assert.deepEqual(plain((await ask([album('A', 'One')])).albums), [album('B', 'Two')])
  assert.equal(requests.length, 3)
  assert.match(requests[2].curation, /already been given every album listed in excludeAlbums \(1 so far\)/)
  // It stops after the second reply.
  assert.equal((await ask([album('A', 'One')])).albums.length, 0)
  assert.equal(requests.length, 5)
  // A long history sends its newest 120 albums, while the filter still knows the oldest.
  const long = [album('A', 'One'), ...Array.from({ length: 130 }, (_, n) => album(`Artist ${n}`, `Title ${n}`))]
  assert.equal((await ask(long)).albums.length, 0)
  assert.equal(requests.at(-1).excludeAlbums.length, 120)
  assert.equal(requests.at(-1).excludeAlbums.at(-1).title, 'Title 129')

  // Batches survive a restart, in order, with those another window saved.
  const store = storage()
  let history = saveAlbumBatch(store, 'k', [], batch(1, [album('A', 'One')]))
  saveAlbumBatch(store, 'k', [], batch(2, [album('B', 'Two')]))
  history = saveAlbumBatch(store, 'k', history, batch(3, [album('C', 'Three')]))
  assert.deepEqual(plain(history).map(item => item.id), ['b1', 'b2', 'b3'])
  assert.deepEqual(plain(readAlbumHistory(store, 'k')), plain(history))
  assert.deepEqual(plain(shownAlbums(history)).map(item => item.title), ['One', 'Two', 'Three'])
  assert.equal(readAlbumHistory(store, 'other').length, 0)
  for (let n = 4; n < 70; n++) history = saveAlbumBatch(store, 'k', history, batch(n, [album(`N${n}`, 'T')]))
  assert.equal(history.length, 60)
  assert.equal(history.at(-1).id, 'b69')

  // Damaged or blocked storage never breaks the panel.
  for (const value of ['{', '{}', 'null', '[null,{"id":"x"},{"id":"y","at":"no","albums":[]}]']) {
    assert.equal(readAlbumHistory({ getItem: () => value, setItem() {} }, 'k').length, 0)
  }
  const blocked = { getItem() { throw Error('blocked') }, setItem() { throw Error('full') } }
  history = saveAlbumBatch(blocked, 'k', [], batch(1, [album('A', 'One')]))
  assert.equal(saveAlbumBatch(blocked, 'k', history, batch(2, [album('B', 'Two')])).length, 2)
  console.log('Album history: exclusions, one retry, editions, saved batches and damaged storage')
})().catch(error => { console.error(error); process.exit(1) })
