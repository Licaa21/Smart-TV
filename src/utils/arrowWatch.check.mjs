import assert from 'node:assert/strict'

// A clock and a frame loop driven by hand, in place of the browser's.
let now = 0
let frames = []
globalThis.performance = { now: () => now }
const listeners = {}
const doc = { hidden: false, addEventListener: (t, fn) => (listeners[t] = fn) }
globalThis.window = { requestAnimationFrame: (fn) => frames.push(fn), MessageChannel: undefined }
globalThis.document = doc
globalThis.MessageChannel = class { constructor() { this.port1 = {}; this.port2 = { postMessage() {} } } }
const { watchArrowHolds, watchArrowResponse } = await import('./arrowWatch.js')

const target = new EventTarget()
const send = (type, keyCode, extra = {}) => {
  const e = Object.assign(new Event(type), { keyCode, repeat: false }, extra)
  Object.defineProperty(e, 'timeStamp', { value: now })
  target.dispatchEvent(e)
}
const frame = (...gaps) => gaps.forEach((g) => { now += g; const due = frames; frames = []; due.forEach((fn) => fn()) })

// A hold of 1 s with downs every 100 ms is one report, with the gaps and what ended it.
const holds = []
watchArrowHolds(target, (h) => holds.push(h))
for (let i = 0; i < 11; i++) { send('keydown', 40); now += 100 }
send('keyup', 40)
assert.equal(holds.length, 1)
assert.equal(holds[0].downs, 11)
assert.equal(holds[0].flaggedRepeats, 0)
assert.deepEqual(holds[0].gapMs, [100, 100, 100])
assert.equal(holds[0].endedBy, 'key up')
// A tap is not a hold.
now += 5000
send('keydown', 40); now += 50; send('keyup', 40)
assert.equal(holds.length, 1)

// Ten taps of Down, each answered by 16 ms frames, make one summary that names its axis.
const summaries = []
watchArrowResponse(target, (s) => summaries.push(s), 10)
for (let i = 0; i < 10; i++) {
  now += 2000
  send('keydown', 40)
  for (let t = 0; t < 700; t += 16) frame(16)
  send('keyup', 40)
}
frame(16)
assert.equal(summaries.length, 1)
assert.equal(summaries[0].axis, 'up/down')
assert.equal(summaries[0].presses, 10)
assert.equal(summaries[0].slow, 0)
assert.ok(summaries[0].firstMs[0] <= 20)

// A held key's repeats are not counted as presses.
summaries.length = 0
now += 2000
send('keydown', 39)
for (let i = 0; i < 20; i++) { now += 100; send('keydown', 39) }
for (let t = 0; t < 700; t += 16) frame(16)
send('keyup', 39)
for (let i = 0; i < 9; i++) { now += 2000; send('keydown', 39); for (let t = 0; t < 700; t += 16) frame(16); send('keyup', 39) }
frame(16)
assert.equal(summaries[0].axis, 'left/right')
assert.equal(summaries[0].presses, 10)
console.log('arrowWatch ok')
