import { knownForCards } from '../seerrPersonCredits.js'

// The actor page's Known For row, under Spotlight's summary cards.
const MAX = 12
// The row's heading and the lines under a poster, in px.
const AROUND = 69 + 86

// Seerr's most voted main parts, else what the library has of them.
export const knownItems = ({ cast, film, showsSection }) => {
  const known = showsSection('seerrPersonAppearances') ? knownForCards(cast, MAX) : []
  if (known.length || !film) return known
  return film.movies.concat(film.series).slice(0, MAX)
}

// Posters take the room left under the row's top, never under 200px tall nor over the 0.8 of the
// Home size that the Classic actor page draws.
export const knownScale = (rowY, posterH) => Math.max(200, Math.min(posterH * 0.8, 1080 - rowY - AROUND)) / posterH
