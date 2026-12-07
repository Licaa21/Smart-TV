import assert from 'node:assert/strict'
import '../../../../scripts/extensionless.mjs'
const { resolveSkipLook, skipPlacement, skipDefaultFill, skipDefaultText, SKIP_BOTTOM_EDGE } = await import('./skipLook.js')

// Untouched settings change nothing for the capsule
let l = resolveSkipLook({})
assert.deepEqual([l.layout, l.fill, l.text, l.accent, l.position, l.size], ['capsule', '', '', '', 'bottomRight', 'medium'])
// The rectangle is always its light fill
l = resolveSkipLook({ skipOverlayLayout: 'rectangle' })
assert.equal(l.fill, '#f4f4f6'); assert.equal(l.fillAlpha, 0.96)
assert.equal(skipDefaultText('rectangle'), '#14161c'); assert.equal(skipDefaultFill('sweep'), '#1e1e28')
// A background or a moved opacity is the person's fill
l = resolveSkipLook({ skipOverlayBackground: '#336699', skipOverlayOpacity: 50 })
assert.deepEqual([l.fill, l.fillAlpha], ['#336699', 0.5])
l = resolveSkipLook({ skipOverlayOpacity: 60 })
assert.deepEqual([l.fill, l.fillAlpha], ['', 0.6])
// Black text on a black fill is moved just far enough to read, text that reads stays
l = resolveSkipLook({ skipOverlayBackground: '#000000', skipOverlayText: '#000000', skipOverlayAccent: '#ffffff' })
assert.notEqual(l.text, '#000000'); assert.equal(l.accent, '#ffffff')
// On a light panel, text that would vanish on it is moved; the same text reads on the default dark one
assert.notEqual(resolveSkipLook({ skipOverlayText: '#ffffff' }, '#f0f0f0').text, '#ffffff')
assert.equal(resolveSkipLook({ skipOverlayText: '#ffffff' }).text, '#ffffff')
// An invalid colour is ignored
assert.equal(resolveSkipLook({ skipOverlayText: 'red' }).text, '')
// Placement: the default corner, the others, and the pivots
assert.deepEqual(skipPlacement('bottomRight', 'medium', 400, 84), { x: 1485, y: 1080 - SKIP_BOTTOM_EDGE - 84, scale: 1, pivotX: 1, pivotY: 1 })
assert.deepEqual(skipPlacement('topLeft', 'large', 400, 84), { x: 35, y: 60, scale: 1.3, pivotX: 0, pivotY: 0 })
assert.deepEqual(skipPlacement('middle', 'small', 400, 84), { x: 760, y: 498, scale: 0.8, pivotX: 0.5, pivotY: 0.5 })
assert.equal(skipPlacement('nonsense', 'x', 400, 84).pivotX, 1)
console.log('skipLook ok')
