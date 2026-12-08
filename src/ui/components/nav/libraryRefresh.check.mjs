// node --conditions=browser src/ui/components/nav/libraryRefresh.check.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

const stubs = {
  'services/jellyfinApi.js': `export const getServerType = () => globalThis.__type
    export const getServerUrl = () => 'http://server'
    export const getUserId = () => 'user'
    export const api = { refreshLibraries: () => globalThis.__scan(), isLibraryScanRunning: async () => false }`,
  'state/browseCache.js': `export const browseRefresh = (d) => globalThis.__refreshed.push(d)`,
}
registerHooks({
  load(url, ctx, next) {
    const hit = Object.keys(stubs).find((key) => url.endsWith('/' + key))
    return hit ? { format: 'module', shortCircuit: true, source: stubs[hit] } : next(url, ctx)
  },
})
globalThis.__refreshed = []
globalThis.__type = 'jellyfin'
const realSetTimeout = globalThis.setTimeout
// Every wait in the module is run at once.
globalThis.setTimeout = (fn) => realSetTimeout(fn, 0)
const { canRefreshLibraries, refreshAllLibraries, refreshNote, refreshIcon } = await import('./libraryRefresh.js')

const admin = { Policy: { IsAdministrator: true } }
assert.equal(canRefreshLibraries(admin), true)
assert.equal(canRefreshLibraries({ Policy: {} }), false)
assert.equal(canRefreshLibraries(null), false)
globalThis.__type = 'plex'
assert.equal(canRefreshLibraries(admin), false)

let asked = 0
globalThis.__scan = async () => asked++
const first = refreshAllLibraries()
// A second press while one is out asks nothing.
refreshAllLibraries()
await first
assert.equal(asked, 1)
await new Promise((resolve) => realSetTimeout(resolve, 20))
assert.deepEqual(globalThis.__refreshed, [{ libraries: true, featured: true }])

globalThis.__scan = async () => {
  throw new Error('no')
}
const failing = refreshAllLibraries()
await failing
assert.ok(['failed', ''].includes(refreshNote()))
assert.equal(globalThis.__refreshed.length, 1)
assert.notEqual(refreshIcon('failed'), refreshIcon(''))
