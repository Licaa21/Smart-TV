// What a Seerr episode says about itself, for the episode popup and the rows of the seasons dialog: its
// number, when it aired, how long it runs, how it was rated and who made it. Each is left out when the
// episode has nothing for it.

const TICKS_PER_MINUTE = 600000000

// S1E4, or nothing when the answer has no numbers.
export const episodeCode = (ep) =>
  ep && ep.ParentIndexNumber != null && ep.IndexNumber != null ? `S${ep.ParentIndexNumber}E${ep.IndexNumber}` : ''

// 8.2, or 8.2 (143) with the votes behind it.
export const ratingText = (ep) =>
  ep && ep.CommunityRating ? `${Number(ep.CommunityRating).toFixed(1)}${ep._voteCount ? ` (${ep._voteCount})` : ''}` : ''

// "52m" or "1h 5m".
export const runtimeText = (ep) => {
  const minutes = ep && ep.RunTimeTicks ? Math.floor(ep.RunTimeTicks / TICKS_PER_MINUTE) : 0
  if (!minutes) return ''
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`
}

// The facts as chips in the popup: date, runtime, rating (the star in the accent). `dateText` is the
// date in the viewer's language, which the caller formats.
export const episodeChips = (ep, dateText) =>
  [
    dateText && { id: 'date', text: dateText },
    runtimeText(ep) && { id: 'time', text: runtimeText(ep) },
    ratingText(ep) && { id: 'rating', text: ratingText(ep), accent: true },
  ].filter(Boolean)

// The people behind it, which only some answers carry.
export const episodeCredits = (ep, labels) =>
  [
    [labels.director, ((ep && ep._directors) || []).join(', ')],
    [labels.writers, ((ep && ep._writers) || []).join(', ')],
  ].filter(([, value]) => value)

// A guest star as the popup draws one: the id that opens their page, when the answer has one.
export const guestStarsOf = (ep) => ((ep && ep._guestStars) || []).filter((star) => star && star.name)
