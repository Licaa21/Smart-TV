// Self-check for rankSeerrByTitle: node src/utils/titleRank.check.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('.') && !/\.(m?js|json)$/.test(spec)) spec += '.js'
    return next(spec, ctx)
  },
})
const { rankSeerrByTitle } = await import('./titleRank.js')

const names = (list) => list.map((x) => x.title || x.name)
// The exact title first, then the one without its leading article, then one that starts with it, then one that contains it.
const found = [{ title: 'Flash Gordon' }, { title: 'Like a Flash' }, { title: 'The Flash' }, { title: 'Flash' }]
assert.deepEqual(names(rankSeerrByTitle(found, 'flash')), ['Flash', 'The Flash', 'Flash Gordon', 'Like a Flash'])
// A title is judged by its best name, so a translated one is found by the name it was made under.
assert.deepEqual(names(rankSeerrByTitle([{ title: 'Altceva' }, { title: 'Traducere', originalTitle: 'Dexter' }], 'dexter')), ['Traducere', 'Altceva'])
// Ties keep the order Seerr sent them in.
assert.deepEqual(names(rankSeerrByTitle([{ name: 'B' }, { name: 'A' }], 'zzz')), ['B', 'A'])
// The Seerr tab: the best matches across films and series, then a row for each.
const { seerrSections } = await import('./titleRank.js')
const of = (mediaType, id) => ({ id, mediaType })
const mixed = [of('tv', 1), of('movie', 2), of('tv', 3), of('tv', 4), of('movie', 5), of('tv', 6), of('movie', 7)]
assert.deepEqual(
  seerrSections(mixed).map((s) => [s.key, s.items.map((i) => i.id)]),
  [['top', [1, 2, 3, 4, 5, 6]], ['movie', [2, 5, 7]], ['tv', [1, 3, 4, 6]]],
)
// One type with a row's worth of titles would only be said twice.
assert.deepEqual(seerrSections([of('movie', 1), of('movie', 2)]).map((s) => s.key), ['movie'])
assert.deepEqual(seerrSections([]), [])

console.log('ok titleRank')
