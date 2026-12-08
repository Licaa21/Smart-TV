// Search's results are Home's rows and cards, and a focused row keeps clear of the top and the bottom.
//   node --conditions=browser src/pages/Search/searchRows.check.mjs
import assert from 'node:assert/strict'
import { stubUnloadable } from '../../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { cardTypeFor, searchRow, rowScroll } = await import('./searchRows.js')

assert.equal(cardTypeFor('Person'), 'circle')
assert.equal(cardTypeFor('Episode'), 'landscape')
assert.equal(cardTypeFor('MusicAlbum'), 'square')
assert.equal(cardTypeFor('Movie'), 'portrait')

const movie = { Id: 'm1', Name: 'Film', Type: 'Movie', ImageTags: { Primary: 'a', Thumb: 'b' }, _serverName: 'Casa', _serverUrl: 'http://server' }
const look = { style: 'modern', modernItemsBottom: 20, spacing: 16 }
const base = { homeRowsStyle: 'v2', homeRowsPosterSize: 'large' }
const row = searchRow({ id: 'movies', title: 'Movies', items: [movie], kind: 'jellyfin' }, look, base)
// Home's card at Home's size, the row naming its count.
assert.equal(row.title, 'Movies (1)')
assert.equal(row.cards[0].h, 440)
assert.equal(row.step, row.box.h)

// Home Rows Image Type applies, and a Home row's own override does not.
const thumb = searchRow({ id: 'movies', title: 'Movies', items: [movie], kind: 'jellyfin' }, { ...look, style: 'classic' },
  { homeRowsStyle: 'v1', homeRowsPosterSize: 'default', homeRowsImageType: 'thumb', homeRowImageTypes: { movies: 'poster' } })
assert.ok(thumb.cards[0].w > thumb.cards[0].h)

// Unified mode names the server on the card.
const badged = searchRow({ id: 'movies', title: 'Movies', items: [movie], kind: 'jellyfin' }, look, base, true)
assert.equal(badged.cards[0].serverName, 'Casa')
assert.equal(row.cards[0].serverName || '', '')

// A Seerr result is a Home card too, and keeps what Seerr sent to open it by.
const found = { id: 9, title: 'Wanted', mediaType: 'movie', posterPath: '/p.jpg' }
const seerr = searchRow({ id: 'seerr', title: 'Seerr', items: [found], kind: 'seerr' }, look, base)
assert.equal(seerr.cards[0].raw._source, found)
assert.equal(seerr.cards[0].h, 440)

// The title comes 100 clear of the top, the end 40 clear of the bottom, and a row in view stays put.
assert.equal(rowScroll(500, 550, 900, 3000), 450)
assert.equal(rowScroll(0, 900, 1300, 3000), 260)
assert.equal(rowScroll(200, 400, 900, 3000), 200)
// A row taller than the screen scrolls no further than its title.
assert.equal(rowScroll(0, 600, 1900, 3000), 500)
assert.equal(rowScroll(0, 900, 1300, 1080), 0)

console.log('searchRows ok')
