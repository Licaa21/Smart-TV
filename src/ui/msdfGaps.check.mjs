// node src/ui/msdfGaps.check.mjs: the gap list scripts/fonts.mjs writes names what each theme face lacks,
// so ui/text.js sends "Željko" in Neon Pulse to Rajdhani's canvas twin, and Press Start 2P's atlas holds
// the fi and fl ligatures the renderer swaps in.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { MSDF_GAPS } from './msdfGaps.js'

assert.ok(MSDF_GAPS['Rajdhani-Regular'].includes('Ž'))
assert.ok(MSDF_GAPS['Rajdhani-Bold'].includes('Ž'))
assert.ok(MSDF_GAPS['Orbitron-Bold'].includes('·'))
assert.equal(MSDF_GAPS['Roboto-Regular'], undefined)
assert.ok(!MSDF_GAPS['PressStart2P-Regular'].includes('i'))
const atlas = JSON.parse(readFileSync(new URL('../../public/fonts/PressStart2P-Regular.msdf.json', import.meta.url), 'utf8'))
const ids = new Set(atlas.chars.map((c) => c.id))
assert.ok(ids.has(0xfb01) && ids.has(0xfb02))
// Romanian's comma-below letters (ș ț Ș Ț) are in no atlas. scripts/patch-renderer.mjs lays them out as the cedilla ones and
// ui/text.js (COMMA_BELOW) lets such text take the atlas, so every atlas must hold ş ţ Ş Ţ, or list them in its gaps (then the
// text goes to the canvas face). An atlas that gains the comma-below letters needs no patch: drop it then.
for (const file of readdirSync(new URL('../../public/fonts/', import.meta.url)).filter((n) => n.endsWith('.msdf.json'))) {
  const name = file.replace('.msdf.json', '')
  const ids = new Set(JSON.parse(readFileSync(new URL('../../public/fonts/' + file, import.meta.url), 'utf8')).chars.map((c) => c.id))
  for (const id of [0x15e, 0x15f, 0x162, 0x163]) {
    assert.ok(ids.has(id) || (MSDF_GAPS[name] || '').includes(String.fromCharCode(id)), name + ' has neither U+' + id.toString(16) + ' nor a gap entry for it')
  }
  for (const id of [0x218, 0x219, 0x21a, 0x21b]) assert.ok(!ids.has(id), name + ' has the comma-below letters now: drop the patch')
}
console.log('msdfGaps ok')
