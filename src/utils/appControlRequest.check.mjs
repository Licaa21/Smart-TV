import assert from 'node:assert/strict'
import { makeDeepLinkGate, readRequestedDeepLink } from './appControlRequest.js'

const tizenWith = (values) => ({
  application: { getCurrentApplication: () => ({ getRequestedAppControl: () => ({ appControl: { data: [{ key: 'PAYLOAD', value: [JSON.stringify({ values: JSON.stringify(values) })] }] } }) }) },
})
const found = readRequestedDeepLink(tizenWith({ id: 'a', type: 'episode', serverid: 's', seasonid: 'ss', seriesid: 'sr', n: 5 }))
assert.deepEqual(found.detail, { id: 'a', type: 'episode', serverId: 's', seasonId: 'ss', seriesId: 'sr', n: '5' })
assert.equal(readRequestedDeepLink(tizenWith({ type: 'movie' })), null)
assert.equal(readRequestedDeepLink({}), null)
assert.equal(readRequestedDeepLink(undefined), null)

const d = (id, n) => ({ id, type: 'movie', serverId: 's', ...(n === undefined ? {} : { n: String(n) }) })
const gate = makeDeepLinkGate()
assert.equal(gate(d('a'), { now: 1000 }), true)
// the event and a page coming back both report one request
assert.equal(gate(d('a'), { now: 1500 }), false)
assert.equal(gate(d('a'), { now: 4000 }), true)
// a look on focus does not take the one acted on last for a new one
assert.equal(gate(d('a'), { onlyNew: true, now: 9000 }), false)
assert.equal(gate(d('b'), { onlyNew: true, now: 9100 }), true)
// a stamped press of the same title is new, an older stamp is the stale request
const stamped = makeDeepLinkGate()
assert.equal(stamped(d('a', 10), { now: 0 }), true)
assert.equal(stamped(d('a', 11), { onlyNew: true, now: 100000 }), true)
assert.equal(stamped(d('a', 10), { onlyNew: true, now: 200000 }), false)
// the request the app started with is known as handled, and a fresh event for it still counts
const started = makeDeepLinkGate()
started.markHandled(d('x'))
assert.equal(started(d('x'), { onlyNew: true, now: 5 }), false)
assert.equal(started(d('x'), { now: 10000 }), true)
// The start request A, then B arrives by the event: a later look that finds A again does not replay it
const replay = makeDeepLinkGate()
replay.markHandled(d('A'))
assert.equal(replay(d('B'), { now: 5000 }), true)
assert.equal(replay(d('A'), { onlyNew: true, now: 9000 }), false)
console.log('appControlRequest ok')
