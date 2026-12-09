import { knownForCards } from '../seerrPersonCredits.js'

// The actor page's Known For row, under Spotlight's summary cards.
const MAX = 12
// The row's heading and the lines under a poster, in px.
const AROUND = 69 + 86

// The actor page's loading placeholder: the photo, name, birth line, biography and Display button, the three
// cards right under them and the posters below.
export const personSkeleton = ({ x, y, box, cardW, cardH }) => {
  const out = []
  const add = (k, dx, dy, w, h, r, color = box) => out.push({ k, x: x + dx, y: y + dy, w, h, r, color })
  add('photo', 0, 0, 125, 125, 63)
  add('name', 150, 20, 260, 48, 8)
  add('born', 150, 86, 420, 21, 4)
  ;[794, 760, 780, 410].forEach((w, i) => add(`bio${i}`, 0, 141 + i * 29, w, 18, 3))
  add('button', 0, 263, 180, 74, 37)
  ;[0, 1, 2].forEach((i) => add(`card${i}`, i * (cardW + 16), 370, cardW, cardH, 14, '#ffffff0c'))
  add('known', 0, 600, 200, 26, 4)
  // Posters stop short of the bottom edge, which the top bar's lower start would run past.
  const posterH = Math.min(288, 1080 - y - 665)
  ;[0, 1, 2, 3, 4, 5, 6].forEach((i) => add(`poster${i}`, i * 216, 665, 192, posterH, 10))
  return out
}

// Seerr's most voted main parts, else what the library has of them.
export const knownItems = ({ cast, film, showsSection }) => {
  const known = showsSection('seerrPersonAppearances') ? knownForCards(cast, MAX) : []
  if (known.length || !film) return known
  return film.movies.concat(film.series).slice(0, MAX)
}

// Posters take the room left under the row's top, never under 200px tall nor over the 0.8 of the
// Home size that the Classic actor page draws.
export const knownScale = (rowY, posterH) => Math.max(200, Math.min(posterH * 0.8, 1080 - rowY - AROUND)) / posterH
