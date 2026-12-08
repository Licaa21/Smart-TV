import { openingAudioStream } from '../../utils/audioStartPlan.js'

// Whether the track AVPlay plays is the one the screen names (`now` is what the engine's audioNow
// says). AVPlay opens a file on the first track the set decodes, so a pick that is that track needs
// no answer from it, and any other pick it can't confirm counts as not playing. A switch the viewer
// made (lenient) is only judged on what AVPlay reports.
export const audioMatches = ({ wanted, now, streams, decodable, lenient }) => {
  if (now.wanted != null && now.playing != null) return now.wanted === now.playing
  if (lenient) return true
  const opening = openingAudioStream(streams, decodable ? (x) => decodable.indexOf(x.index) >= 0 : undefined)
  return !!opening && opening.index === wanted
}
