import assert from 'node:assert/strict'
import '../../scripts/extensionless.mjs'
const { addDays, backdropOf, posterOf, readyToWatchOf, stillOf, thumbOf, withLibraryArt } = await import('./calendarEntries.js')

const url = (id, type, o = {}) => `S/${id}/${type}/${o.tag || ''}`
const copies = {
  series: { Id: 'series', ImageTags: { Primary: 'p1' }, BackdropImageTags: ['b1'] },
  bare: { Id: 'bare', ImageTags: {}, BackdropImageTags: [] },
  ep1: { Id: 'ep1', ImageTags: { Primary: 's1' }, UserData: { Played: true } },
  ep2: { Id: 'ep2', ImageTags: {}, UserData: { Played: false } },
}
const facts = (id) => copies[id]
const ep = (o) => ({ kind: 'episode', day: new Date(2026, 10, 1), posterUrl: 'sonarr-poster', backdropUrl: 'sonarr-fanart', stillUrl: 'sonarr-still', ...o })

// The server's picture first, Sonarr's for what it has none of.
const held = withLibraryArt(ep({ itemId: 'series', episodeId: 'ep1' }), facts, url)
assert.deepEqual(posterOf(held), ['S/series/Primary/p1', 'sonarr-poster'])
assert.deepEqual(backdropOf(held), ['S/series/Backdrop/b1', 'sonarr-fanart'])
assert.deepEqual(stillOf(held, false), ['S/ep1/Primary/s1', 'sonarr-still'])
assert.deepEqual(stillOf(held, true), [])
assert.equal(thumbOf(held, false), 'S/ep1/Primary/s1')
assert.equal(thumbOf(held, true), 'S/series/Backdrop/b1')
const bare = withLibraryArt(ep({ itemId: 'bare', episodeId: 'ep2' }), facts, url)
assert.deepEqual(posterOf(bare), ['sonarr-poster'])
assert.deepEqual(stillOf(bare, false), ['sonarr-still'])
// An entry the server holds nothing for is returned as it was.
const none = ep({})
assert.equal(withLibraryArt(none, facts, url), none)

// Ready to watch leaves out what is watched.
const today = new Date(2026, 10, 2)
const entries = [held, bare].map((e, i) => ({ ...e, day: addDays(today, -1 - i) }))
assert.equal(readyToWatchOf(entries, today).length, 2)
assert.deepEqual(readyToWatchOf(entries, today, (e) => e.watched).map((e) => e.episodeId), ['ep2'])
console.log('calendarEntries ok')
