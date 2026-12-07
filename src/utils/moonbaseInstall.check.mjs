// The setup wizard's Moonbase row offers the fork's plugin, only on Jellyfin and only where the server has none.
//   node --conditions=browser src/utils/moonbaseInstall.check.mjs
import assert from 'node:assert/strict'
import { MOONBASE_GUID, MOONBASE_MANIFEST_URL, installMoonbase, shouldOfferMoonbase } from './moonbaseInstall.js'

assert.ok(MOONBASE_MANIFEST_URL.includes('Licaa21/Plugin'), 'the fork manifest, not upstream')

// Only a Jellyfin server whose Ping says 404 or "not installed".
assert.equal(shouldOfferMoonbase('jellyfin', null, { status: 404 }), true)
assert.equal(shouldOfferMoonbase('jellyfin', { installed: false }, null), true)
assert.equal(shouldOfferMoonbase('jellyfin', { installed: true }, null), false)
assert.equal(shouldOfferMoonbase('jellyfin', { installed: true, settingsSyncEnabled: false }, null), false, 'installed, sync off')
assert.equal(shouldOfferMoonbase('jellyfin', null, { status: 401 }), false, 'a refused token says nothing')
assert.equal(shouldOfferMoonbase('jellyfin', null, new Error('timeout')), false, 'a timeout says nothing')
for (const type of ['emby', 'plex', 'silo']) assert.equal(shouldOfferMoonbase(type, null, { status: 404 }), false, type)

// The install adds the fork's repository once, then installs the package from it.
const calls = []
const api = {
  getRepositories: async () => [{ Name: 'Other', Url: 'https://x/m.json', Enabled: true }],
  setRepositories: async (r) => calls.push(['set', r]),
  installPackage: async (name, params) => calls.push(['install', name, params]),
}
await installMoonbase(api)
assert.equal(calls[0][1].length, 2)
assert.equal(calls[0][1][1].Url, MOONBASE_MANIFEST_URL)
assert.deepEqual(calls[1], ['install', 'Moonbase', { assemblyGuid: MOONBASE_GUID, repositoryUrl: MOONBASE_MANIFEST_URL }])

calls.length = 0
await installMoonbase({ ...api, getRepositories: async () => [{ Name: 'Moonbase', Url: MOONBASE_MANIFEST_URL, Enabled: true }] })
assert.deepEqual(calls.map((c) => c[0]), ['install'], 'an enabled repository is not added again')
console.log('moonbaseInstall ok')
