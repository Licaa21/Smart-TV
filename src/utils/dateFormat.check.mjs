import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

// West of UTC, so a date read in local time would land on the day before.
process.env.TZ = 'America/New_York'

const stub = (src) => `data:text/javascript,${encodeURIComponent(src)}`
registerHooks({
  resolve(spec, ctx, next) {
    if (/\/uiLocale(\.js)?$/.test(spec)) return { url: stub('export const uiLocale = () => "en-US"'), shortCircuit: true }
    if (spec.startsWith('.') && !/\.m?js$/.test(spec)) spec += '.js'
    return next(spec, ctx)
  },
})

const { formatDetailReleaseDate } = await import('./dateFormat.js')

const item = { ProductionYear: 2024, PremiereDate: '2024-03-15T00:00:00.0000000Z' }
assert.equal(formatDetailReleaseDate(item, { showFullDate: false, dateFormat: 'monthDay' }), '2024')
assert.equal(formatDetailReleaseDate(item, { showFullDate: true, dateFormat: 'monthDay' }), 'Mar 15, 2024')
assert.equal(formatDetailReleaseDate(item, { showFullDate: true, dateFormat: 'dayMonth' }), '15 Mar 2024')
assert.equal(formatDetailReleaseDate(item, { showFullDate: true, dateFormat: 'system' }), 'Mar 15, 2024')

// A missing, unreadable or .NET minimum date falls back to the year.
assert.equal(formatDetailReleaseDate({ ProductionYear: 1999 }, { showFullDate: true, dateFormat: 'monthDay' }), '1999')
assert.equal(formatDetailReleaseDate({ ProductionYear: 1999, PremiereDate: 'not-a-date' }, { showFullDate: true, dateFormat: 'monthDay' }), '1999')
assert.equal(formatDetailReleaseDate({ ProductionYear: 1999, PremiereDate: '0001-01-01T00:00:00.0000000Z' }, { showFullDate: true, dateFormat: 'monthDay' }), '1999')
assert.equal(formatDetailReleaseDate({}, { showFullDate: true, dateFormat: 'monthDay' }), '')

// A server east of UTC holds a release day as its own midnight, the evening before in UTC.
const full = (PremiereDate) => formatDetailReleaseDate({ PremiereDate }, { showFullDate: true, dateFormat: 'dayMonth' })
assert.equal(full('1990-12-24T22:00:00.0000000Z'), '25 Dec 1990')
assert.equal(full('1972-03-13T22:00:00.0000000Z'), '14 Mar 1972')
assert.equal(full('2024-03-15T05:00:00.0000000Z'), '15 Mar 2024')

console.log('dateFormat ok')
