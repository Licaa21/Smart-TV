import assert from 'node:assert/strict'
import { stubUnloadable } from '../../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { audioMatches } = await import('./audioCheck.js')

const streams = [{ index: 1, codec: 'truehd' }, { index: 2, codec: 'ac3' }, { index: 3, codec: 'eac3' }]
const silent = { wanted: null, playing: null }
// What AVPlay reports wins.
assert.equal(audioMatches({ wanted: 3, now: { wanted: 2, playing: 2 }, streams }), true)
assert.equal(audioMatches({ wanted: 3, now: { wanted: 2, playing: 1 }, streams, lenient: true }), false)
// When it says nothing, only the track the file opens on is believed, which skips what the set can't decode.
assert.equal(audioMatches({ wanted: 2, now: silent, streams, decodable: [2, 3] }), true)
assert.equal(audioMatches({ wanted: 3, now: silent, streams, decodable: [2, 3] }), false)
assert.equal(audioMatches({ wanted: 1, now: silent, streams }), true)
assert.equal(audioMatches({ wanted: 3, now: silent, streams, lenient: true }), true)
