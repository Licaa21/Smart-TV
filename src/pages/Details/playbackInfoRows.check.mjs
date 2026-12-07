// What the Playback Info popup says, worked out from the answer of a dry run of the start.
//   node --conditions=browser src/pages/Details/playbackInfoRows.check.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(spec, ctx, next) {
    // The platform module reads the package's version, which plain node won't import.
    if (/\/platform(\.js)?$/.test(spec)) return { url: "data:text/javascript,export const isVega=()=>false;export const isXbox=()=>false;export const isTizen=()=>false;export const isWebOS=()=>false;export const getPlatform=()=>''", shortCircuit: true }
    if (/package\.json$/.test(spec)) return { url: "data:text/javascript,export default {version:'0.0.0'};export const version='0.0.0'", shortCircuit: true }
    if (/services\/i18n(\.js)?$/.test(spec)) return { url: 'data:text/javascript,export default (s)=>s', shortCircuit: true }
    if (spec.startsWith('.') && !/\.m?js(on)?$/.test(spec)) spec += '.js'
    return next(spec, ctx)
  },
})
const { buildPlaybackInfo, playMethod, bitrateText } = await import('./playbackInfoRows.js')

assert.equal(bitrateText(69600000), '69.6 Mbps')
assert.equal(bitrateText(640000), '640 kbps')
assert.equal(bitrateText(0), null)
assert.equal(playMethod({ supportsDirectPlay: true }), 'direct')
assert.equal(playMethod({ supportsDirectStream: true }), 'stream')
assert.equal(playMethod({}), 'transcode')

const source = {
  Container: 'mkv',
  Bitrate: 20000000,
  MediaStreams: [
    { Type: 'Video', Codec: 'hevc', Index: 0, Width: 3840, Height: 2160 },
    { Type: 'Audio', Codec: 'eac3', Index: 1, Channels: 6, DisplayTitle: 'English - Dolby Digital+ - 5.1', BitRate: 640000 },
    { Type: 'Subtitle', Codec: 'pgssub', Index: 2, DisplayTitle: 'English - PGSSUB', DeliveryMethod: 'Embed' },
  ],
}

// A direct play is sent as it is, with nothing to explain, and Off when no subtitle is picked.
const direct = buildPlaybackInfo({ supportsDirectPlay: true, source, transcodeReasons: [], maxStreamingBitrate: 60000000 }, { audioStreamIndex: 1 })
assert.equal(direct.method, 'direct')
assert.deepEqual(direct.reasons, [])
assert.equal(direct.sections.find((s) => s.id === 'subtitle').lines[0], 'Off')
assert.ok(direct.sections.find((s) => s.id === 'file').lines.some((l) => l.indexOf('MKV') !== -1))

// A server stream with only the container named repackages and re-encodes nothing.
const stream = buildPlaybackInfo({ supportsDirectStream: true, source, transcodeReasons: ['ContainerNotSupported'], maxStreamingBitrate: 60000000 }, { audioStreamIndex: 1 })
assert.equal(stream.method, 'stream')
assert.match(stream.summary, /container/i)

// A bitrate over the limit re-encodes the picture and keeps the audio.
const over = buildPlaybackInfo({ source, transcodeReasons: ['ContainerBitrateExceedsLimit'], maxStreamingBitrate: 10000000 }, { audioStreamIndex: 1 })
assert.equal(over.method, 'transcode')
assert.match(over.summary, /Video is re-encoded/)
assert.ok(over.reasons.length >= 1)

console.log('playbackInfoRows ok')
