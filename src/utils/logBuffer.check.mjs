// Self-check for logBuffer.js: node src/utils/logBuffer.check.mjs
import assert from 'node:assert/strict'
import { persistableLines, restoreLines, trimLogBuffer } from './logBuffer.js'

const request = (n) => ({ category: 'Network', level: 'Debug', n })
const other = (n) => ({ category: 'Playback', level: 'Information', n })
const isRequestLine = (e) => e.category === 'Network' && e.level === 'Debug'

// The oldest request line goes first, and the oldest line only when none is a request.
assert.deepEqual(trimLogBuffer([other(1), request(2), other(3), request(4)], 3, isRequestLine).map((e) => e.n), [1, 3, 4])
assert.deepEqual(trimLogBuffer([other(1), other(2), other(3)], 2, isRequestLine).map((e) => e.n), [2, 3])

// Only lines that are not requests are kept, without the device block, and the last ones when there are many.
const line = (n, extra = {}) => ({ timestamp: `t${n}`, level: 'Information', category: 'Playback', message: `m${n}`, context: {}, ...extra })
const kept = persistableLines([request(1), line(2, { device: { big: 1 } }), request(3), line(4)], 10, isRequestLine)
assert.deepEqual(kept.map((e) => e.message), ['m2', 'm4'])
assert.ok(kept.every((e) => !('device' in e)))
assert.deepEqual(persistableLines([1, 2, 3, 4].map((i) => line(i)), 2, isRequestLine).map((e) => e.message), ['m3', 'm4'])

// They come back marked as from the previous run, and broken storage gives nothing.
const raw = JSON.stringify([{ timestamp: 't1', level: 'Information', category: 'Playback', message: 'a', context: { x: 1 } }])
assert.deepEqual(restoreLines(raw), [{ timestamp: 't1', level: 'Information', category: 'Playback', message: 'a', context: { x: 1, previousRun: true } }])
assert.deepEqual(restoreLines(null), [])
assert.deepEqual(restoreLines('{nope'), [])
console.log('ok logBuffer')
