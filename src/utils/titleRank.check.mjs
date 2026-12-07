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
console.log('ok titleRank')
