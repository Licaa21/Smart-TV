// node src/utils/timeParts.check.mjs: the diagnostic report's breakdown adds up what each wrapped call took, keeps `this`
// and the result, counts a call that throws, starts again after each take, and does nothing to what isn't there.
import assert from 'node:assert/strict'
import { timeParts, timePageParts } from './timeParts.js'

let t = 0
const parts = timeParts(() => t)
const box = {
  n: 2,
  slow(ms) { t += ms; return this.n * ms },
  boom() { t += 7; throw new Error('boom') },
}
parts.wrap(box, 'slow', 'frame')
parts.wrap(box, 'boom', 'save')
parts.wrap(box, 'missing', 'json')
parts.wrap(undefined, 'x', 'json')
assert.equal(box.missing, undefined)
assert.equal(box.slow(10), 20)
box.slow(5)
assert.throws(() => box.boom(), /boom/)
assert.deepEqual(parts.take(), { frameMs: 15, saveMs: 7 })
assert.deepEqual(parts.take(), {})
box.slow(1)
assert.deepEqual(parts.take(), { frameMs: 1 })
// response.json() is replaced to be timed: same value, same error, and a body still reads only once.
const win = {
  JSON: { parse: JSON.parse, stringify: JSON.stringify },
  Response: class extends Response {},
}
const page = timePageParts(win, timeParts(() => (t += 1)))
assert.deepEqual(await new win.Response('\ufeff{"a":[1,"ș"]}').json(), { a: [1, 'ș'] })
await assert.rejects(new win.Response('<html>').json(), SyntaxError)
const once = new win.Response('{}')
await once.json()
await assert.rejects(once.json(), TypeError)
assert.ok(page.take().jsonMs > 0)

// The report's own saving is not counted as the app's.
const saved = []
const store = { Storage: class { setItem(k) { t += 5; saved.push(k) } }, JSON: { parse: JSON.parse, stringify: JSON.stringify } }
const own = timePageParts(store, timeParts(() => t))
new store.Storage().setItem('moonfin_diag_ring', '[]')
assert.deepEqual(own.take(), {})
new store.Storage().setItem('moonfin_settings', '{}')
assert.deepEqual(own.take(), { saveMs: 5 })
assert.deepEqual(saved, ['moonfin_diag_ring', 'moonfin_settings'])

console.log('timeParts.check: ok')
