import assert from 'node:assert/strict'
import { canvasLift, canvasRestingPercent, canvasTransform, pgsBackgroundBox, pgsPictureStyle } from './pgsLook.js'

const s = { pgsSubtitlePosition: 'bottom', pgsSubtitleSize: 'medium' }
assert.equal(canvasRestingPercent(s, false), 6)
assert.equal(canvasRestingPercent({ pgsSubtitlePosition: 'higher' }, true), 36)
// resting bottom 1015.2, controls top 850: up by 165
assert.equal(canvasLift(s, false, 850), 165)
assert.equal(canvasLift(s, false, 1070), 0)
assert.equal(canvasLift(s, false, null), 0)
assert.equal(canvasTransform(s, 165, false), 'translateY(-165px)')
assert.equal(canvasTransform({ pgsSubtitlePosition: 'middle', pgsSubtitleSize: 'large' }, 0, true), 'translateY(-216px) scale(1.2)')
assert.equal(canvasTransform({ pgsSubtitlePosition: 'higher', pgsSubtitleSize: 'large' }, 100, false), 'translateY(-100px)')
assert.deepEqual(pgsPictureStyle({}), { opacity: '', filter: '' })
assert.deepEqual(pgsPictureStyle({ pgsSubtitleOpacity: 50, pgsSubtitleBrightness: 80 }), { opacity: '0.5', filter: 'brightness(80%)' })
assert.equal(pgsBackgroundBox({ pgsSubtitleBackground: 0 }, { left: 0.2, top: 0.8, width: 0.6, height: 0.1 }), null)
assert.equal(pgsBackgroundBox({ pgsSubtitleBackground: 50 }, null), null)
const box = pgsBackgroundBox({ pgsSubtitleBackground: 50 }, { left: 0.2, top: 0.8, width: 0.6, height: 0.1 })
assert.equal(box.left, 19)
assert.equal(box.width, 62)
assert.match(box.background, /rgba\(0, 0, 0, 0\.5\)/)
console.log('pgsLook ok')

assert.equal(canvasLift({pgsSubtitlePosition: 'bottom'}, false, 900, 810, 135), Math.max(0, Math.round(135 + 810 * 0.94 - 900)), 'a letterboxed canvas is measured from its own top and height')
