import assert from 'node:assert/strict'
import { toCedilla } from './i18n.js'

// The four comma-below letters become the cedilla ones the atlas has; everything else stays.
assert.equal(toCedilla('Sortare și filtrare, Țară, Ștefan, Ținte'), 'Sortare şi filtrare, Ţară, Ştefan, Ţinte')
assert.equal(toCedilla('ăâîĂÂÎ {n} şţ'), 'ăâîĂÂÎ {n} şţ')
console.log('i18n ok')
