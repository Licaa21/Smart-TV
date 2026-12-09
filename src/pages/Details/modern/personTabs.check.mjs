// Modern's actor page: the library's titles and Seerr's two lists as tabs, and no More Like This, which only repeated them.
import assert from 'node:assert/strict'
import '../../../../scripts/extensionless.mjs'
import { stubUnloadable } from '../../../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { tabsFor } = await import('./tabs.js')

const none = []
const d = (extra) => ({
  item: { Type: 'Person' }, showsSection: () => true, extras: none, collectionSections: none, seasons: none, episodes: none,
  personMovies: [{ Id: 'm' }], personSeries: none, albumTracks: none, artistAlbums: none, collectionItems: none, cast: none, crew: none,
  studios: none, similar: [{ Id: 'm' }], reviews: none, seerr: {}, personAppearances: none, personCrew: none, personGuest: none, personMusic: none, ...extra,
})
const ids = (data) => tabsFor(data).map((t) => t.id)
assert.deepEqual(ids(d()), ['movies'])
assert.deepEqual(ids(d({ personCrew: [{ Id: 'c' }], personAppearances: [{ Id: 'a' }] })), ['movies', 'personCrew', 'personAppearances'])
// What only More Like This used to show has tabs of its own.
assert.deepEqual(ids(d({ personGuest: [{ Id: 'g' }], personMusic: [{ Id: 'v' }] })), ['movies', 'personGuest', 'personMusic'])
// A film keeps its More Like This.
assert.ok(ids(d({ item: { Type: 'Movie' } })).includes('similar'))
console.log('personTabs ok')
process.exit(0)
