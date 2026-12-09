import assert from 'node:assert/strict'
import { register } from 'node:module'

const stub = 'data:text/javascript,' + encodeURIComponent('export const get = () => undefined')
register(
  'data:text/javascript,' +
    encodeURIComponent(
      `export const resolve = (s, c, next) => (s.endsWith('state/settings.js') ? { url: ${JSON.stringify(stub)}, shortCircuit: true } : next(s, c))`,
    ),
)
const { chromiumMajorOf, computePerfTier } = await import('./perfTier.js')

// The user's Q67A (2021, Tizen 6.0) names no "Chrome/".
const q67a = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36'
assert.equal(chromiumMajorOf(q67a), 76)
assert.equal(computePerfTier(q67a), 'mid')
assert.equal(computePerfTier('Mozilla/5.0 (SMART-TV; LINUX; Tizen 2.4.0) AppleWebKit/538.1 (KHTML, like Gecko) Version/2.4 TV Safari/538.1'), 'low')
assert.equal(computePerfTier('Mozilla/5.0 (Web0S) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/53.0.2785.34 Safari/537.36'), 'low')
assert.equal(computePerfTier('Mozilla/5.0 (SMART-TV; LINUX; Tizen 9.0) AppleWebKit/537.36 (KHTML, like Gecko) 120.0.6099.5/9.0 TV Safari/537.36'), 'high')
assert.equal(computePerfTier(''), 'low')
console.log('perfTier ok')
