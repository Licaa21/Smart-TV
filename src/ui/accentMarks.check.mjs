// A picked accent reaches the watched check and the unplayed count, with an ink that reads on it.
import assert from 'node:assert/strict'
import { stubUnloadable } from '../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { withAccents } = await import('./theme.js')

const base = { colors: { accent: '#FF00A4DC', accentSecondary: '#FF00A4DC', onAccent: '#FFFFFFFF', onBadge: '#FFFFFFFF', badgeWatched: '#FF30D158', badgeUnplayed: '#FF0A84FF', buttonActive: '#FF000000', rangeProgress: '#FF000000' } }
assert.equal(withAccents(base, {}, 'home'), base)
const white = withAccents(base, { accentHome: '#ffffff' }, 'home').colors
assert.equal(white.badgeWatched.toLowerCase(), '#ffffffff')
assert.equal(white.badgeUnplayed, white.badgeWatched)
assert.equal(white.onMark, '#FF000000')
// The favorite and Seerr marks keep their own ink
assert.equal(white.onBadge, '#FFFFFFFF')
console.log('accentMarks ok')
