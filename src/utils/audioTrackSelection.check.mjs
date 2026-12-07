// Self-check for audioTrackSelection.js: node src/utils/audioTrackSelection.check.mjs
import assert from 'node:assert/strict'
import { register } from 'node:module'

register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function resolve(spec, ctx, next) {
  if (spec.startsWith('.') && !/\\.m?js$/.test(spec)) return next(spec + '.js', ctx)
  return next(spec, ctx)
}`)
)

const { selectPreferredAudioStream } = await import('./audioTrackSelection.js')

const frenchFilmStreams = [
  { index: 2, language: 'pol', title: 'Polish AC3 5.1', channels: 6, isDefault: true, isOriginal: false },
  { index: 3, language: 'fre', title: 'French DTS-HD MA 5.1', channels: 6, isDefault: false, isOriginal: true },
  { index: 4, language: 'fre', title: 'French AC3 5.1', channels: 6, isDefault: false, isOriginal: true },
  { index: 5, language: 'eng', title: 'Komentarz reżysera', channels: 2, isDefault: false, isOriginal: false }
]

// originallanguage prefers IsOriginal over IsDefault and English commentary.
assert.equal(
  selectPreferredAudioStream(frenchFilmStreams, {
    audioLanguage: 'originallanguage',
    originalLanguage: 'fr'
  })?.index,
  3
)

// When no stream is flagged isOriginal, falls back to item originalLanguage metadata.
const unflagged = frenchFilmStreams.map((s) => ({ ...s, isOriginal: false }))
assert.equal(
  selectPreferredAudioStream(unflagged, {
    audioLanguage: 'OriginalLanguage',
    originalLanguage: 'fr'
  })?.index,
  3
)

// Falls through to fallbackAudioLanguage when neither isOriginal nor originalLanguage matches.
assert.equal(
  selectPreferredAudioStream(unflagged, {
    audioLanguage: 'originallanguage',
    fallbackAudioLanguage: 'pol'
  })?.index,
  2
)

// preferDefaultAudioTrack still takes precedence when explicitly enabled.
assert.equal(
  selectPreferredAudioStream(frenchFilmStreams, {
    audioLanguage: 'originallanguage',
    originalLanguage: 'fr',
    preferDefaultAudioTrack: true
  })?.index,
  2
)

// ---- The fork's audio codec order and stereo preference (carried over from the old app's tests) ----
const track = (index, language, extra) => ({ index, language, channels: 2, ...extra })
const pick = (list, settings) => selectPreferredAudioStream(list, settings)

{
  const truehd = track(1, 'eng', { codec: 'truehd', channels: 8 })
  const eac3 = track(2, 'eng', { codec: 'eac3', channels: 6 })
  const ac3 = track(3, 'eng', { codec: 'ac-3', channels: 6 })
  const aac = track(4, 'eng', { codec: 'aac', channels: 2 })
  const quality = ['truehd', 'dtshd', 'dts', 'eac3', 'ac3', 'flac', 'pcm', 'opus', 'aac', 'vorbis', 'mp3']
  const english = { audioLanguage: 'eng', audioCodecOrder: quality }

  // The viewer's codec order settles ties before the channel count.
  assert.equal(pick([aac, ac3, eac3, truehd], english), truehd)
  assert.equal(pick([truehd, eac3, aac], { audioLanguage: 'eng', audioCodecOrder: ['aac', 'eac3', 'truehd'] }), aac)
  assert.equal(pick([truehd, ac3, eac3], { audioLanguage: 'eng', audioCodecOrder: ['ac3', 'eac3', 'truehd'] }), ac3)

  // A codec the order leaves out ranks last, and spellings of one codec rank together (dca is dts, ac-3 is ac3).
  const dca = track(5, 'eng', { codec: 'dca', channels: 6 })
  const odd = track(6, 'eng', { codec: 'wmapro', channels: 8 })
  assert.equal(pick([odd, ac3, dca], english), dca)
  assert.equal(pick([odd, aac], english), aac)

  // DTS-HD is told apart from the DTS core by its profile.
  const core = track(7, 'eng', { codec: 'dts', profile: 'DTS', channels: 6 })
  const hd = track(8, 'eng', { codec: 'dts', profile: 'DTS-HD MA', channels: 6 })
  assert.equal(pick([core, hd], english), hd)
  assert.equal(pick([hd, core], { audioLanguage: 'eng', audioCodecOrder: ['dts', 'dtshd'] }), core)

  // The language always beats the codec order, and without an order the channel count decides.
  const ger = track(9, 'ger', { codec: 'aac' })
  assert.equal(pick([truehd, ger], { ...english, audioLanguage: 'deu' }), ger)
  const gerTruehd = track(10, 'ger', { codec: 'truehd' })
  assert.equal(pick([gerTruehd, ger, truehd], { ...english, audioLanguage: 'deu' }), gerTruehd)
  assert.equal(pick([aac, eac3, truehd], { audioLanguage: 'eng' }), truehd)
  assert.equal(pick([aac, ac3, eac3], { audioLanguage: 'eng' }), eac3)

  // An empty saved order is no order, and with no track in the named language the order does not pick the language.
  const first = { index: 0, language: 'eng', codec: 'ac3', channels: 6 }
  const second = { index: 1, language: 'eng', codec: 'truehd', channels: 6 }
  assert.equal(pick([first, second], { audioLanguage: 'eng', audioCodecOrder: [] }), first)
  assert.equal(pick([first, second], { audioLanguage: 'eng' }), first)
  const german = { index: 0, language: 'ger', codec: 'ac3', channels: 6, isDefault: true }
  const french = { index: 1, language: 'fre', codec: 'truehd', channels: 6, isDefault: true }
  assert.equal(pick([german, french], { audioLanguage: 'jpn', audioCodecOrder: ['truehd', 'ac3'] }), german)
  assert.equal(pick([german, french], { preferDefaultAudioTrack: true, audioCodecOrder: ['truehd', 'ac3'] }), german)
}

{
  const ac3Surround = { index: 3, language: 'eng', codec: 'ac3', channels: 6 }
  const ac3Stereo = { index: 4, language: 'eng', codec: 'ac3', channels: 2 }
  const truehd = { index: 2, language: 'eng', codec: 'truehd', channels: 8 }

  // A stereo cap, downmix or the stereo preference takes the track that fits.
  assert.equal(pick([ac3Surround, ac3Stereo], { audioLanguage: 'eng', maxAudioChannels: 2 }), ac3Stereo)
  assert.equal(pick([ac3Surround, ac3Stereo], { audioLanguage: 'eng', downmixToStereo: true }), ac3Stereo)
  assert.equal(pick([ac3Surround, ac3Stereo], { audioLanguage: 'eng', preferStereoAudio: true }), ac3Stereo)
  // With no cap, or Auto, surround still wins.
  assert.equal(pick([ac3Surround, ac3Stereo], { audioLanguage: 'eng' }), ac3Surround)
  assert.equal(pick([ac3Surround, ac3Stereo], { audioLanguage: 'eng', maxAudioChannels: 'auto' }), ac3Surround)
  // The codec order still comes first, and when nothing fits the nearest track goes first.
  const flacStereo = { index: 5, language: 'eng', codec: 'flac', channels: 2 }
  assert.equal(pick([ac3Stereo, truehd, flacStereo], { audioLanguage: 'eng', maxAudioChannels: 2, audioCodecOrder: ['truehd', 'flac', 'ac3'] }), truehd)
  const eight = { index: 6, language: 'eng', codec: 'ac3', channels: 8 }
  assert.equal(pick([eight, ac3Surround], { audioLanguage: 'eng', maxAudioChannels: 2 }), ac3Surround)
}
console.log('audioTrackSelection ok')
