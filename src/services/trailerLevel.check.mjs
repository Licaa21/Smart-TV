import assert from 'node:assert/strict'
import { stubUnloadable } from '../../scripts/stubUnloadable.mjs'
stubUnloadable()
const { pickTrailerLevel } = await import('./youtubeTrailer.js')

const levels = [
  { bitrate: 12000000, videoCodec: 'avc1.64002a' },
  { bitrate: 9000000, videoCodec: 'vp09.00.40.08' },
  { bitrate: 5000000, videoCodec: 'avc1.640028' },
  { bitrate: 1000000, videoCodec: 'avc1.4d401f' },
]
assert.equal(pickTrailerLevel(levels, 8000000), 2, 'the best H.264 that fits')
assert.equal(pickTrailerLevel(levels, 100), 3, 'the smallest when nothing fits')
assert.equal(pickTrailerLevel([], 8000000), -1)
console.log('trailerLevel ok')
