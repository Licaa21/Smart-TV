// Classic's actor row: smaller cards from the left edge. The card draws itself from Home's Poster Size, so the cell has to
// carry the scale to it, or full-size posters overlap in smaller places.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import '../../../../scripts/extensionless.mjs'
import { stubUnloadable } from '../../../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { mediaRowFor } = await import('./sections.js')

const items = [{ Id: 'a', Type: 'Movie' }, { Id: 'b', Type: 'Movie' }]
const small = mediaRowFor('p', 'Movies', items, {}, 1700, 'portrait', { inset: 0, scale: 0.8 })
assert.deepEqual(small.cells.map((c) => [c.x, c.cardW, c.cardH, c.scale]), [[0, 192, 288, 0.8], [216, 192, 288, 0.8]])
assert.deepEqual([small.titleX, small.clipX, small.clipW], [0, -20, 1680])
// Every other row is as it was.
const full = mediaRowFor('c', 'Cast', items, {}, 1700)
assert.deepEqual([full.titleX, full.clipX, full.clipW, full.cells[0].x, full.cells[0].cardW, full.cells[0].scale], [60, 40, 1620, 60, 240, 1])
assert.match(readFileSync(new URL('./Row.jsx', import.meta.url), 'utf8'), /scale=\{c\(\)\.scale\}/)
console.log('personRow ok')
process.exit(0)
