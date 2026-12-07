import * as settings from '../../../state/settings.js'
import { checkSeerr, seerrState } from '../../../state/seerr.js'
import { api, getServerUrl, getApiKey } from '../../../services/jellyfinApi.js'
import { loadCalendar, seriesProgress } from '../../../services/calendarApi.js'
import { shiftedNow } from '../../../utils/clock.js'
import { getImageUrl } from '../../../utils/helpers.js'
import { addDays, behindOnSeries, calendarAllows, followsSeries, isEpisode, playableId, startOfDay, withLibraryArt } from '../../../utils/calendarEntries.js'

// The whole calendar window loaded once and filtered with the calendar settings. loadCalendar
// caches the fetch, so each screen asks on its own.

const count = (value, fallback) => (typeof value === 'number' && value >= 0 ? Math.trunc(value) : fallback)

// Watch state per series, fetched once and kept between screens.
let progress = {}

// The server's own copy of what the calendar lists (a title, an episode, a movie) with its pictures and whether it is
// watched, read 50 at a time. The pictures are the server's own first, and Sonarr's or Radarr's only for what it has none of.
const readServerCopies = async (entries) => {
  const ids = []
  entries.forEach((e) => {
    ;[e.itemId, playableId(e)].forEach((id) => {
      if (id && ids.indexOf(id) < 0) ids.push(id)
    })
  })
  const found = new Map()
  for (let i = 0; i < ids.length; i += 50) {
    const page = await api.getItems({ Ids: ids.slice(i, i + 50).join(','), EnableUserData: true, EnableTotalRecordCount: false }).catch(() => null)
    ;((page && page.Items) || []).forEach((item) => found.set(item.Id, item))
  }
  return found
}

export const calendarNow = () => shiftedNow(settings.get('timeOffsetHours'))

/** Loads the window around today, as {loading, problem, all, now, today, windowStart, windowEnd}. */
export const loadCalendarData = async (refresh = false, s = settings.all()) => {
  await checkSeerr().catch(() => null)
  const info = seerrState().pluginInfo
  const now = calendarNow()
  const today = startOfDay(now)
  const windowStart = addDays(today, -count(info && info.calendarDaysBack, 14))
  const windowEnd = addDays(today, count(info && info.calendarDaysAhead, 90) + 1)
  const result = await loadCalendar({
    serverUrl: getServerUrl(),
    token: getApiKey(),
    start: windowStart,
    end: windowEnd,
    unmonitored: s.calendarIncludeUnmonitored === true,
    refresh,
  })
  // My shows and spoiler safe read watch state, fetched once per series.
  if (s.calendarScope === 'myShows' || s.calendarSpoilerSafe === true) {
    const ids = []
    result.entries.forEach((e) => {
      if (isEpisode(e) && e.itemId && !progress[e.itemId] && ids.indexOf(e.itemId) < 0) ids.push(e.itemId)
    })
    if (ids.length) progress = { ...progress, ...(await seriesProgress(api, ids)) }
  }
  // A read that fails leaves the entries with Sonarr's and Radarr's pictures and nothing watched.
  const copies = result.entries.length ? await readServerCopies(result.entries).catch(() => new Map()) : new Map()
  const url = getServerUrl()
  const withArt = result.entries.map((e) => withLibraryArt(e, (id) => copies.get(id), (id, type, options) => getImageUrl(url, id, type, options)))
  const at = calendarNow()
  return { loading: false, problem: result.problem, all: withArt, now: at, today: startOfDay(at), windowStart, windowEnd }
}

/** The entries the calendar settings keep, and whether an entry hides its spoilers. */
export const filterCalendar = (all, s = settings.all()) => {
  const followed = new Set()
  Object.keys(progress).forEach((id) => {
    if (followsSeries(progress[id])) followed.add(id)
  })
  const spoilerSafe = s.calendarSpoilerSafe === true
  return {
    entries: all.filter((e) => calendarAllows(e, s, followed)),
    hidesSpoilers: (e) => spoilerSafe && isEpisode(e) && behindOnSeries(progress[e.itemId]),
  }
}

// The settings the views draw with, so a change from Settings redraws them.
const LOOK_KEYS = [
  'calendarStyle', 'calendarScope', 'calendarShowEpisodes', 'calendarShowMovies', 'calendarLibraryIds', 'calendarShowSpecials',
  'calendarShowBadges', 'calendarColorBy', 'calendarImageType', 'calendarSpoilerSafe', 'calendarSelectAction',
  'calendarRequestButton', 'calendarIncludeUnmonitored', 'radarrCalendarShowCinema', 'radarrCalendarShowDigital',
  'radarrCalendarShowPhysical', 'navbarPosition', 'visualTheme', 'customThemeId', 'oledMode', 'focusBorderColor',
  'clockDisplay', 'dateFormat', 'timeOffsetHours', 'calendarWeekStart',
]
export const lookKey = () => LOOK_KEYS.map((k) => JSON.stringify(settings.get(k))).join('|')
