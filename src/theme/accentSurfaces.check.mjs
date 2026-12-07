import assert from 'node:assert/strict'
import { ACCENT_ALL_KEYS, anyAccentPicked, effectiveAccent, pickedAccent, surfaceOfPattern } from './accentSurfaces.js'

assert.equal(pickedAccent({ accentHome: '#ff0000' }, 'home'), '#ff0000')
assert.equal(pickedAccent({ accentHome: 'red' }, 'home'), '')
assert.equal(pickedAccent({}, 'home'), '')
// Achievements wear Settings' pick until given their own
assert.equal(effectiveAccent({ accentSettings: '#112233' }, 'achievements'), '#112233')
assert.equal(effectiveAccent({ accentSettings: '#112233', accentAchievements: '#445566' }, 'achievements'), '#445566')
assert.equal(effectiveAccent({ accentSettings: '#112233' }, 'home'), '')
assert.equal(anyAccentPicked({ accentOther: '#fff' }), true)
assert.equal(anyAccentPicked({ accentOther: '' }), false)
assert.ok(ACCENT_ALL_KEYS.includes('focusBorderColor') && ACCENT_ALL_KEYS.length === 11)
const surfaces = { '/home': 'home', '/settings': 'settings', '/player/:id': 'player', '/livetv': 'liveTv', '/details/:id': 'details', '/person/:id': 'details', '/seerr/item/:mediatype/:id': 'details', '/library/:id': 'other', '/search': 'other' }
Object.keys(surfaces).forEach((p) => assert.equal(surfaceOfPattern(p), surfaces[p], p))
console.log('accentSurfaces ok')
