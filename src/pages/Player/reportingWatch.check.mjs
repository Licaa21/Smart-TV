import assert from 'node:assert/strict'
import { AFTER_RELOAD_MS, HEAL_EVERY_MS, QUIET_MS, watchReporting } from './reportingWatch.js'

const healthy = { hasSession: true, progressActive: true, sinceOkMs: 4000, failures: 0 }
const T = 10 * 60 * 1000
const look = (over = {}) => watchReporting({ state: healthy, now: T, noSessionChecks: 0, healedAt: 0, loggedAt: 0, reloadedAt: 0, reloadedHere: false, ...over })

// a healthy session is left alone
assert.deepEqual(look(), { heal: false, log: null })

// reports off while playing: start them again, once a minute at most
const off = { ...healthy, progressActive: false }
assert.equal(look({ state: off }).heal, true)
assert.equal(look({ state: off }).log.level, 'error')
assert.equal(look({ state: off, healedAt: T - HEAL_EVERY_MS + 1 }).heal, false)
assert.equal(look({ state: off, healedAt: T - HEAL_EVERY_MS }).heal, true)

// the server has taken nothing for a while: said once every five minutes
const quiet = { ...healthy, sinceOkMs: QUIET_MS + 1 }
assert.match(look({ state: quiet }).log.message, /has not taken a progress report/)
assert.equal(look({ state: quiet, faultLoggedAt: T - 60 * 1000 }).log, null)
assert.notEqual(look({ state: quiet, faultLoggedAt: T - 5 * 60 * 1000 }).log, null)
// a session that began a moment ago is not quiet
assert.equal(look({ state: { ...healthy, sinceOkMs: 2000 } }).log, null)

// no session: said only after two looks in a row, and never started
const none = { hasSession: false, progressActive: false, sinceOkMs: null }
assert.equal(look({ state: none, noSessionChecks: 1 }).log, null)
assert.match(look({ state: none, noSessionChecks: 2 }).log.message, /no session/)
assert.equal(look({ state: none, noSessionChecks: 5 }).heal, false)

// a line a minute after a reload for the item now playing, and a fault is not held back by those lines
const t2 = 20 * 60 * 1000
const reloaded = { reloadedAt: t2 - 60 * 1000, reloadedHere: true }
assert.equal(look({ now: t2, ...reloaded, loggedAt: 0 }).log.message, 'Reporting check after a reload')
assert.equal(look({ now: t2, ...reloaded, loggedAt: t2 - 1000 }).log, null)
assert.match(look({ state: quiet, now: t2, ...reloaded, loggedAt: t2 - 1000 }).log.message, /has not taken/)
// not for another item, and not after the quarter of an hour
assert.equal(look({ now: t2, reloadedAt: t2 - 60 * 1000, reloadedHere: false }).log, null)
assert.equal(look({ now: t2, reloadedAt: t2 - AFTER_RELOAD_MS - 1, reloadedHere: true }).log, null)
console.log('reportingWatch ok')
