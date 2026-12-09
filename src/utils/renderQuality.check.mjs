// Self-check for renderQuality.js: the three choices give their fraction of 1080, and anything else draws at full size.
//   node src/utils/renderQuality.check.mjs
import assert from 'node:assert/strict'
import { renderScaleFor } from './renderQuality.js'

assert.equal(renderScaleFor('1080'), 1)
assert.equal(renderScaleFor('900'), 900 / 1080)
assert.equal(renderScaleFor('720'), 720 / 1080)
assert.equal(renderScaleFor(undefined), 1)
assert.equal(renderScaleFor('4k'), 1)
console.log('renderQuality.check: ok')
