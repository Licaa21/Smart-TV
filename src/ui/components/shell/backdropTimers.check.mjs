// A backdrop is asked for once focus rests, and the one on screen leaves while focus keeps moving.
//   node src/ui/components/shell/backdropTimers.check.mjs
import assert from 'node:assert/strict'
import { mock } from 'node:test'
import { backdropTimers } from './backdropTimers.js'

mock.timers.enable({ apis: ['setTimeout'] })
const seen = []
const make = (fadeWhileMovingMs) =>
  backdropTimers({ settleMs: 150, fadeWhileMovingMs, ask: (url) => seen.push(url), drop: () => seen.push('drop') })

// Focus rests: the picture is asked for, and the one on screen is not dropped while it loads.
const t = make(300)
t.move('a', true)
mock.timers.tick(150)
mock.timers.tick(1000)
assert.deepEqual(seen.splice(0), ['a'])

// Focus goes on without resting: the picture on screen leaves, and only the last card is asked for.
for (const url of ['b', 'c', 'd']) {
  t.move(url, true)
  mock.timers.tick(120)
}
assert.deepEqual(seen.splice(0), ['drop'])
mock.timers.tick(30)
assert.deepEqual(seen.splice(0), ['d'])

// Back on the picture on screen: nothing is asked for or dropped.
t.move('e', true)
mock.timers.tick(100)
t.rest()
mock.timers.tick(1000)
assert.deepEqual(seen.splice(0), [])

// Without the moving fade, as Home's Classic rows have it, nothing is ever dropped.
const plain = make(0)
for (const url of ['b', 'c', 'd', 'e']) {
  plain.move(url, true)
  mock.timers.tick(120)
}
mock.timers.tick(30)
assert.deepEqual(seen.splice(0), ['e'])

console.log('backdropTimers ok')
