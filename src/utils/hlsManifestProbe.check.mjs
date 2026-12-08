import assert from 'node:assert/strict'
import { describeHlsManifest, firstVariantUri, redactToken } from './hlsManifestProbe.js'

assert.equal(redactToken('main.m3u8?a=1&api_key=SECRET&b=2'), 'main.m3u8?a=1&api_key=…&b=2')
assert.equal(redactToken('x?ApiKey=SECRET'), 'x?ApiKey=…')
assert.equal(firstVariantUri('#EXTM3U\n#EXTINF:6,\nseg0.mp4'), null)

const master = '#EXTM3U\n#EXT-X-STREAM-INF:CODECS="av01.0.12M.10,ac-3"\nmain.m3u8?api_key=SECRET\n'
const media = '#EXTM3U\n#EXT-X-MAP:URI="init.mp4?api_key=SECRET"\n'
const asked = []
globalThis.fetch = async (url) => {
  asked.push(url)
  return { ok: true, text: async () => (url.includes('main.m3u8') ? media : master) }
}
const info = await describeHlsManifest('http://server/videos/1/master.m3u8?api_key=SECRET')
assert.ok(info.master.includes('av01.0.12M.10'))
assert.ok(info.media.includes('#EXT-X-MAP'))
assert.ok(!(info.master + info.media).includes('SECRET'))
assert.equal(asked[1], 'http://server/videos/1/main.m3u8?api_key=SECRET')
