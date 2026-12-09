// node src/utils/seerrEpisodeFacts.check.mjs
import assert from 'node:assert/strict'
import { episodeChips, episodeCode, episodeCredits, guestStarsOf, ratingText, runtimeText } from './seerrEpisodeFacts.js'

const ep = { ParentIndexNumber: 1, IndexNumber: 4, RunTimeTicks: 52 * 600000000, CommunityRating: 8.24, _voteCount: 143, _directors: ['A', 'B'], _writers: [] }

assert.equal(episodeCode(ep), 'S1E4')
assert.equal(episodeCode({ IndexNumber: 4 }), '')
assert.equal(runtimeText(ep), '52m')
assert.equal(runtimeText({ RunTimeTicks: 65 * 600000000 }), '1h 5m')
assert.equal(runtimeText({}), '')
assert.equal(ratingText(ep), '8.2 (143)')
assert.equal(ratingText({ CommunityRating: 7 }), '7.0')
assert.equal(ratingText({}), '')

// Each chip is left out when the episode has nothing for it, and only the rating is in the accent.
assert.deepEqual(episodeChips(ep, '22 sept. 2016').map((c) => [c.id, c.text, !!c.accent]), [
  ['date', '22 sept. 2016', false],
  ['time', '52m', false],
  ['rating', '8.2 (143)', true],
])
assert.deepEqual(episodeChips({}, ''), [])
assert.deepEqual(episodeChips({ RunTimeTicks: 600000000 }, '').map((c) => c.id), ['time'])

assert.deepEqual(episodeCredits(ep, { director: 'Director', writers: 'Writers' }), [['Director', 'A, B']])
assert.deepEqual(guestStarsOf({ _guestStars: [{ name: 'X' }, null, { id: '1' }] }).length, 1)
assert.deepEqual(guestStarsOf({}), [])
console.log('seerrEpisodeFacts ok')
