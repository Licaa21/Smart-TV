// Discover's titles are Home's cards, a request saying where it stands, and no tile puts a backdrop behind the rows.
//   node --conditions=browser src/pages/Seerr/discoverCards.check.mjs
import assert from 'node:assert/strict'
import { stubUnloadable } from '../../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { discoverItem, discoverSettings } = await import('./seerrModels.js')
const { isSeerrTile } = await import('../../utils/seerrHomeRows.js')
const { shapeRow } = await import('../../ui/components/home/cards.js')

const title = { id: 7, title: 'Wanted', mediaType: 'movie', releaseDate: '2024-05-01', posterPath: '/p.jpg', mediaInfo: { status: 3 } }
const request = (id, status) => discoverItem({ ...title, _requestId: id, _requestStatus: status })
// A title asked for twice keeps a card for each request.
assert.equal(request(5, 1).Id, 'seerr-request-5')
assert.equal(request(5, 1).Subtitle, 'Pending')
assert.equal(request(6, 2).Subtitle, 'Requested')
assert.equal(request(8, 3).Subtitle, 'Declined')
assert.equal(discoverItem(title).Id, 'seerr-movie-7')
assert.equal(discoverItem(title).Subtitle, undefined)
assert.equal(discoverItem(title)._source, title)

// Home's card size and shape.
const row = shapeRow({ id: 'trending', key: 'trending', type: 'portrait', items: [request(5, 1)], isSeerrRow: true }, { style: 'modern' }, { homeRowsStyle: 'v2', homeRowsPosterSize: 'large' })
assert.equal(row.cards[0].h, 440)
assert.equal(row.cards[0].restLine, 'Pending')

// Posters whatever Home Rows Image Type says, as the old screen drew them.
for (const homeRowsStyle of ['v1', 'v2']) {
  const set = discoverSettings({ homeRowsStyle, homeRowsPosterSize: 'default', homeRowsImageType: 'thumb', homeRowImageTypes: { trending: 'banner' } })
  const [card] = shapeRow({ id: 'trending', key: 'trending', type: 'portrait', items: [discoverItem(title)], isSeerrRow: true }, { style: homeRowsStyle === 'v1' ? 'classic' : 'modern' }, set).cards
  assert.ok(card.w < card.h, homeRowsStyle)
}

for (const type of ['shortcut', 'genre', 'studio', 'network']) assert.ok(isSeerrTile({ _seerrType: type }), type)
assert.ok(!isSeerrTile({ _seerrType: 'item' }))
assert.ok(!isSeerrTile(null))

console.log('discoverCards ok')
