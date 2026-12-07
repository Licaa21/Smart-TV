// The Tizen standby recovery: one reload at a time, a bound on each, backoff retries, a key press retry,
// and a late success clearing the error. A fake clock stands in for the timers.
//   node --conditions=browser src/pages/Player/standbyRecovery.check.mjs
import assert from 'node:assert/strict'
import { RECHECK_MS, RELOAD_TIMEOUT_MS, STILL_RUNNING_MS, createStandbyRecovery, retryDelay } from './standbyRecovery.js'

const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }

// A clock and a timer list the check moves by hand.
const harness = (reloads) => {
  let clock = 1000 // never 0, which the controller reads as no reload running (Date.now is never 0)
  let nextId = 1
  const timers = new Map()
  const events = []
  const calls = []
  const rec = createStandbyRecovery({
    reload: (overtaken) => {
      calls.push({ at: clock, overtaken })
      return reloads.shift()()
    },
    onFailed: () => events.push('failed'),
    onRecovered: () => events.push('recovered'),
    now: () => clock,
    later: (fn, ms) => { const id = nextId++; timers.set(id, { at: clock + ms, fn }); return id },
    cancel: (id) => timers.delete(id),
  })
  const advance = async (ms) => {
    const end = clock + ms
    for (;;) {
      const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
      if (!due) break
      clock = Math.max(clock, due[1].at)
      timers.delete(due[0])
      due[1].fn()
      await flush()
    }
    clock = end
    await flush()
  }
  return { rec, advance, events, calls, pending: () => timers.size }
}

// The delays back off and then stay at the longest.
assert.deepEqual([0, 1, 2, 3, 9].map(retryDelay), [5000, 10000, 20000, 30000, 30000])

// A reload that works is the end of it, with nothing left scheduled.
{
  const h = harness([async () => true])
  h.rec.run()
  await flush()
  assert.deepEqual(h.events, ['recovered'])
  assert.equal(h.pending(), 0)
}

// A failure shows the error and tries again after the first delay, then the next, and a success takes the error down.
{
  const h = harness([async () => false, async () => false, async () => true])
  h.rec.run()
  await flush()
  assert.deepEqual(h.events, ['failed'])
  await h.advance(4999)
  assert.equal(h.calls.length, 1)
  await h.advance(1)
  assert.equal(h.calls.length, 2)
  assert.deepEqual(h.events, ['failed', 'failed'])
  await h.advance(10000)
  assert.equal(h.calls.length, 3)
  assert.deepEqual(h.events, ['failed', 'failed', 'recovered'])
  assert.equal(h.pending(), 0)
}

// A reload that throws counts as failed.
{
  const h = harness([async () => { throw new Error('offline') }])
  h.rec.run()
  await flush()
  assert.deepEqual(h.events, ['failed'])
}

// A reload that overtook (Back, another item) says nothing and schedules nothing.
{
  const h = harness([async () => null])
  h.rec.run()
  await flush()
  assert.deepEqual(h.events, [])
  assert.equal(h.pending(), 0)
}

// A reload that never settles is given up on after the bound, and a late success still clears the error.
{
  let finish
  const h = harness([() => new Promise((resolve) => { finish = resolve })])
  h.rec.run()
  h.rec.run() // already in flight: no second reload
  await flush()
  assert.equal(h.calls.length, 1)
  await h.advance(RELOAD_TIMEOUT_MS)
  assert.deepEqual(h.events, ['failed'])
  finish(true)
  await flush()
  assert.deepEqual(h.events, ['failed', 'recovered'])
  assert.equal(h.pending(), 0)
}

// A reload that timed out but is young enough is left running: a retry waits and looks again, and only a dead one is replaced.
{
  const h = harness([() => new Promise(() => {}), async () => true])
  h.rec.run()
  await h.advance(RELOAD_TIMEOUT_MS)
  assert.deepEqual(h.events, ['failed'])
  // The scheduled retry comes at 5 s and finds the first reload still running.
  await h.advance(5000)
  assert.equal(h.calls.length, 1)
  await h.advance(STILL_RUNNING_MS)
  assert.equal(h.calls.length, 2)
  assert.deepEqual(h.events, ['failed', 'recovered'])
}

// A key press retries at once, with the timer cancelled, and the run it started can be told it was overtaken.
{
  const h = harness([async () => false, async () => true])
  h.rec.run()
  await flush()
  assert.equal(h.pending(), 1)
  h.rec.manual()
  await flush()
  assert.equal(h.calls.length, 2)
  assert.deepEqual(h.events, ['failed', 'recovered'])
  assert.equal(h.pending(), 0)
  assert.equal(h.calls[0].overtaken(), true)
  assert.equal(h.calls[1].overtaken(), false)
}

// Once stopped, nothing more happens.
{
  const h = harness([async () => false])
  h.rec.run()
  await flush()
  h.rec.stop()
  assert.equal(h.pending(), 0)
  await h.advance(60000)
  assert.equal(h.calls.length, 1)
}
// Another item starting drops the waiting retry and orphans a reload still running.
{
  const h = harness([async () => false, async () => true])
  h.rec.run()
  await flush()
  h.rec.forget()
  assert.equal(h.pending(), 0)
  await h.advance(60000)
  assert.equal(h.calls.length, 1)
  assert.equal(h.calls[0].overtaken(), true)
}
console.log('standbyRecovery ok', RECHECK_MS)
