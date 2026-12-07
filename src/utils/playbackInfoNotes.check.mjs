import assert from 'node:assert/strict'
import { buildForkNotes } from './playbackInfoNotes.js'

const streams = (n, extra = {}) => ({ MediaStreams: [{ Type: 'Video', Codec: 'hevc', ...extra }, ...Array.from({ length: n - 1 }, () => ({ Type: 'Audio' }))] })
const ids = (o) => buildForkNotes({ tizen: true, ...o }).map((n) => `${n.id}:${n.tone}`)

assert.deepEqual(buildForkNotes({ tizen: false, method: 'transcode', source: streams(42), reasonKeys: ['streamcountexceedslimit'] }), [], 'only the Samsung player')
assert.deepEqual(ids({ method: 'transcode', source: streams(42), reasonKeys: ['streamcountexceedslimit'] }), ['streams:tip'])
assert.deepEqual(ids({ method: 'direct', source: streams(42), settings: { allowManyStreams: true } }), ['streams:info'])
assert.deepEqual(ids({ method: 'direct', source: streams(10), settings: { allowManyStreams: true } }), [])
assert.deepEqual(ids({ method: 'remux', source: { MediaStreams: [{ Type: 'Video', Codec: 'av1' }] } }), ['av1:tip'])
assert.deepEqual(ids({ method: 'remux', source: { MediaStreams: [{ Type: 'Video', Codec: 'av1' }] }, settings: { forceCompatibleAv1Transcode: true } }), ['av1:info'])
assert.deepEqual(ids({ method: 'direct', source: { MediaStreams: [{ Type: 'Video', Codec: 'av1' }] } }), [])
const dv = { MediaStreams: [{ Type: 'Video', Codec: 'hevc', VideoRangeType: 'DOVIWithELHDR10' }] }
assert.deepEqual(ids({ method: 'direct', source: dv, settings: { dolbyVisionAsHdr10: true } }), ['dolby:info'])
assert.deepEqual(ids({ method: 'transcode', source: dv, reasonKeys: ['videorangetypenotsupported'] }), ['dolby:tip'])
const big = { MediaStreams: [{ Type: 'Video', Codec: 'hevc', Level: 156, Width: 3840 }] }
assert.deepEqual(ids({ method: 'direct', source: big, settings: { allowHevcLevel52: true } }), ['hevc:info'])
assert.deepEqual(ids({ method: 'transcode', source: big, reasonKeys: ['videolevelnotsupported'] }), ['hevc:tip'])
assert.deepEqual(ids({ method: 'transcode', source: big, reasonKeys: ['audiocodecnotsupported'] }), [])
console.log('playbackInfoNotes ok')
