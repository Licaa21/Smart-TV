// node src/ui/components/modals/seerrEpisodeLayout.check.mjs
import assert from 'node:assert/strict'
import { EP, castContentW, castX, layoutEpisode } from './seerrEpisodeLayout.js'

// Every paragraph wraps to the lines the test says.
const fixed = (n) => () => n
const base = { title: 'T', description: 'D', chips: 3, stars: 4, credits: 2, lines: fixed(2) }

// The info column is what the stylesheet left: 1180 less 48, the 400 still, 40, and 48.
assert.equal(EP.INFO_X, 488)
assert.equal(EP.INFO_W, 644)

// A full episode stays under the limit, and its description is what the panel has left.
const full = layoutEpisode({ ...base, description: 'long', lines: (t) => (t === 'long' ? 30 : 1) })
assert.ok(full.H <= EP.MAX_H, `height ${full.H}`)
assert.equal(full.descH + full.descMaxScroll, 30 * EP.DESC_LH)
assert.ok(full.descMaxScroll > 0)
// The pieces stack in order: facts, description, guest stars, people.
assert.ok(full.chipsY < full.descY && full.descY < full.castY && full.castY < full.creditsY)
assert.ok(full.creditsY + 26 + 2 * 30 <= full.hintY)

// A short description is shown whole, with nothing to scroll.
const short = layoutEpisode(base)
assert.equal(short.descH, 2 * EP.DESC_LH)
assert.equal(short.descMaxScroll, 0)

// An episode with only a title has the still's height for its body.
const bare = layoutEpisode({ title: 'T', description: '', chips: 0, stars: 0, credits: 0, lines: fixed(1) })
assert.equal(bare.bodyY + EP.STILL_H + EP.HINT_GAP + EP.HINT_H + EP.PAD_BOTTOM, bare.H)

// A title of five lines is held to two.
assert.equal(layoutEpisode({ ...base, lines: (t) => (t === 'T' ? 5 : 1) }).titleH, 2 * EP.TITLE_LH)

assert.equal(castX(2), 2 * (EP.CAST_W + EP.CAST_GAP))
assert.equal(castContentW(0), 0)
assert.equal(castContentW(3), 3 * EP.CAST_W + 2 * EP.CAST_GAP)
console.log('seerrEpisodeLayout ok')
