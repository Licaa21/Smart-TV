// The fork's name and version on the devices page, and the update check taking the highest release.
//   node --conditions=browser src/utils/forkIdentity.check.mjs
import assert from 'node:assert/strict'
import { FORK_CLIENT_NAME, clientIdentity, newestRelease, versionOfTag } from './forkIdentity.js'

assert.deepEqual(clientIdentity('Moonfin for Tizen', '3.1.1', '3.0.0'), { appName: FORK_CLIENT_NAME, appVersion: '3.0.0' })
assert.deepEqual(clientIdentity('Moonfin for Tizen', '3.1.1', undefined), { appName: 'Moonfin for Tizen', appVersion: '3.1.1' })
assert.deepEqual(clientIdentity('Moonfin for Tizen', '3.1.1', ''), { appName: 'Moonfin for Tizen', appVersion: '3.1.1' })

assert.equal(versionOfTag('fork-v1.10.0'), '1.10.0')
assert.equal(versionOfTag('v3.1.1'), '3.1.1')

// The same comparison versionChecker.js uses.
const compare = (a, b) => {
  const x = a.split('.').map((n) => parseInt(n, 10) || 0)
  const y = b.split('.').map((n) => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1
  }
  return 0
}
const release = (tag, extra = {}) => ({ tag_name: tag, draft: false, prerelease: false, assets: [{ name: 'a.wgt' }], ...extra })
const hasPackage = (r) => r.assets.some((a) => a.name.endsWith('.wgt'))

// GitHub listed fork-v1.9.9 above fork-v1.10.0, whatever their dates.
assert.equal(newestRelease([release('fork-v1.9.9'), release('fork-v1.10.0'), release('fork-v1.9.8')], hasPackage, compare).tag_name, 'fork-v1.10.0')
// A draft, a prerelease and a release with no package for this TV are never the newest.
const skipped = [release('fork-v1.11.0', { draft: true }), release('fork-v1.10.5', { prerelease: true }), release('fork-v1.10.4', { assets: [] }), release('fork-v1.10.0')]
assert.equal(newestRelease(skipped, hasPackage, compare).tag_name, 'fork-v1.10.0')
assert.equal(newestRelease([], hasPackage, compare), null)
console.log('forkIdentity ok')
