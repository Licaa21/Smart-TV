import { stubUnloadable } from '../../../../scripts/stubUnloadable.mjs'
import assert from 'node:assert/strict'

stubUnloadable()
const { knownItems, knownScale } = await import('./known.js')

const cast = [
  { id: 1, title: 'One', mediaType: 'movie', posterPath: '/1.jpg', backdropPath: '/1b.jpg', voteCount: 5 },
  { id: 2, title: 'Two', mediaType: 'movie', posterPath: '/2.jpg', backdropPath: '/2b.jpg', voteCount: 50 },
]
const film = { movies: [{ Id: 'm' }], series: [{ Id: 's' }] }
const all = () => true
const names = (args) => knownItems(args).map((it) => it.Name || it.Id)

// Seerr's most voted first, else what the library has: Seerr off, nothing there, or its appearances hidden.
assert.deepEqual(names({ cast, film, showsSection: all }), ['Two', 'One'])
assert.deepEqual(names({ cast: undefined, film, showsSection: all }), ['m', 's'])
assert.deepEqual(names({ cast, film, showsSection: (s) => s !== 'seerrPersonAppearances' }), ['m', 's'])
assert.deepEqual(names({ cast: [], film: null, showsSection: all }), [])

// Posters take the room under the row's top, between 200px tall and 0.8 of the Home size.
assert.equal(knownScale(640, 360), (1080 - 640 - 155) / 360)
assert.equal(knownScale(300, 360), 0.8)
assert.equal(knownScale(900, 360), 200 / 360)

console.log('known: ok')
