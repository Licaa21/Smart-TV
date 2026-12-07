// Which audio pick a Samsung start leaves to the player and which it asks the server to build.
//   node src/utils/audioStartPlan.check.mjs
import assert from 'node:assert/strict'
import { audioStartNeedsServer, openingAudioStream } from './audioStartPlan.js'

const streams = [{ index: 4, codec: 'flac' }, { index: 5, codec: 'truehd' }, { index: 6, codec: 'ac3' }]

// A pick that is not the first track is asked of the server, and the first track is left to the player.
assert.equal(audioStartNeedsServer({ wanted: streams[2], audioStreams: streams }), true)
assert.equal(audioStartNeedsServer({ wanted: streams[1], audioStreams: streams }), true)
assert.equal(audioStartNeedsServer({ wanted: streams[0], audioStreams: streams }), false)

// Live TV, Force Direct Play and a missing pick or track list are left alone.
assert.equal(audioStartNeedsServer({ wanted: streams[2], audioStreams: streams, isLiveTV: true }), false)
assert.equal(audioStartNeedsServer({ wanted: streams[2], audioStreams: streams, forceDirectPlay: true }), false)
assert.equal(audioStartNeedsServer({ wanted: null, audioStreams: streams }), false)
assert.equal(audioStartNeedsServer({ wanted: streams[2], audioStreams: [] }), false)
assert.equal(audioStartNeedsServer({ wanted: streams[2] }), false)

// AVPlay leaves TrueHD out of its list, so a file that starts on it opens on the next track the set decodes.
const truehdFirst = [{ index: 5, codec: 'truehd' }, { index: 6, codec: 'ac3' }, { index: 7, codec: 'ac3' }]
const canDecode = (stream) => stream.codec !== 'truehd'
assert.equal(openingAudioStream(truehdFirst, canDecode).index, 6)
assert.equal(openingAudioStream(truehdFirst).index, 5)
assert.equal(openingAudioStream([{ index: 5, codec: 'truehd' }], canDecode).index, 5)
assert.equal(openingAudioStream([], canDecode), null)

// A pick in the codec it opens on is left to the player, which queues the switch at a start; a reload has none queued.
assert.equal(audioStartNeedsServer({ wanted: truehdFirst[2], audioStreams: truehdFirst, canDecode, allowSameCodec: true }), false)
assert.equal(audioStartNeedsServer({ wanted: truehdFirst[1], audioStreams: truehdFirst, canDecode, allowSameCodec: true }), false)
assert.equal(audioStartNeedsServer({ wanted: truehdFirst[2], audioStreams: truehdFirst, canDecode }), true)

// A pick in another codec, or one the set cannot decode, is built on the server.
const flacFirst = [{ index: 4, codec: 'flac' }, { index: 6, codec: 'ac3' }]
assert.equal(audioStartNeedsServer({ wanted: flacFirst[1], audioStreams: flacFirst, canDecode, allowSameCodec: true }), true)
assert.equal(audioStartNeedsServer({ wanted: truehdFirst[0], audioStreams: truehdFirst, canDecode, allowSameCodec: true }), true)

// The server's and the player's shapes of a stream read the same.
const serverShape = [{ Index: 4, Codec: 'FLAC' }, { Index: 6, Codec: 'AC3' }]
assert.equal(audioStartNeedsServer({ wanted: serverShape[1], audioStreams: serverShape, allowSameCodec: true }), true)
assert.equal(audioStartNeedsServer({ wanted: serverShape[0], audioStreams: serverShape }), false)

console.log('audioStartPlan ok')
