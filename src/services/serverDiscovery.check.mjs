// The fork's subnet walk: the likely ports on every address first, its own server's port 2364 over http only, and two
// fallback subnets for a TV that cannot tell its own.
//   node --conditions=browser src/services/serverDiscovery.check.mjs
import assert from 'node:assert/strict'
import '../../scripts/extensionless.mjs'
const { FALLBACK_PREFIXES, buildPrivateSubnetCandidates } = await import('./serverDiscovery.js')

const walk = (originScheme, prefixes = { '192.168.50': true }, currentHostByPrefix = { '192.168.50': 42 }) =>
  buildPrivateSubnetCandidates({ prefixes, currentHostByPrefix, originScheme })

const http = walk('http')
assert.equal(http.length, 253 * 8, 'both schemes on two ports, Plex, 2364 and the two Silo ports, minus our own address')
for (const url of ['http://192.168.50.1:8096', 'https://192.168.50.1:8920', 'http://192.168.50.1:32400', 'http://192.168.50.1:2364', 'http://192.168.50.1:8080'])
  assert.ok(http.includes(url), url)
assert.ok(!http.includes('https://192.168.50.1:2364'), 'the extra port is plain http only')
assert.ok(!http.some((url) => url.includes('192.168.50.42:')), 'not the TV itself')

// An https page only reaches https servers.
const https = walk('https', { '10.0.0': true }, {})
assert.equal(https.length, 254 * 2)
assert.ok(https.every((url) => url.startsWith('https://')))

// The likely ports come first on every address, so a server high in the subnet shows after a few hundred requests.
const file = walk('file', { '192.168.1': true }, {})
const likely = (url) => /^(http:\/\/[^/]+:(8096|2364)|https:\/\/[^/]+:(8096|8920))$/.test(url)
assert.ok(file.slice(0, 254 * 4).every(likely), 'http 8096 and 2364, https 8096 and 8920 come first')
assert.ok(!file.slice(254 * 4).some(likely))
assert.ok(file.indexOf('http://192.168.1.142:2364') < 254 * 4)
assert.ok(file.indexOf('https://192.168.1.142:8920') < 254 * 4, 'an https-only server is reached early too')
assert.ok(file.indexOf('http://192.168.1.1:32400') >= 254 * 4, 'Plex and Silo come after')
assert.ok(walk('https', { '10.0.0': true }, {}).slice(0, 254).every((url) => /^https:\/\/[^/]+:8096$/.test(url)))

assert.deepEqual(walk('http', {}, {}), [], 'nothing to walk without a prefix')
assert.deepEqual(FALLBACK_PREFIXES, ['192.168.1', '192.168.0'])
console.log('serverDiscovery ok')
