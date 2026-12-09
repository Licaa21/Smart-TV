import $L from '../../services/i18n.js'
import { hex } from '../../ui/color.js'
import { For, Show, batch, createEffect, createMemo, createSignal, on, onCleanup, onMount } from 'solid-js'
import Spinner from '../../ui/components/Spinner.jsx'
import SeerrPill, { pillWidth } from '../../ui/components/seerr/SeerrPill.jsx'
import MediaRow from '../../ui/components/home/MediaRow.jsx'
import BackdropLayer from '../../ui/components/shell/BackdropLayer.jsx'
import { FOCUS_MOVING_FADE_MS, FOCUS_SETTLE_MS } from '../../ui/components/shell/backdropTimers.js'
import DiscoverRow from './DiscoverRow.jsx'
import { textWidth } from '../../ui/components/seerr/look.js'
import { shapeRow } from '../../ui/components/home/cards.js'
import { homeLook, rowBox } from '../../ui/components/home/look.js'
import { posterSizeScale, homeRowSpacing } from '../../ui/components/home/modernCardLayout.js'
import { keyed } from '../../ui/components/library/pageKit.js'
import { fontFor, uiFont, cssShift } from '../../ui/text.js'
import { theme, navOnLeft } from '../../ui/theme.js'
import { focusNav } from '../../app/focus.js'
import { router } from '../../app/router.js'
import { getStore } from '../../state/store.js'
import * as seerrApi from '../../services/seerrApi.js'
import hydrateRequestMediaItems, { hydrateRecentlyAddedItems, hydrateWatchlistItems } from '../../utils/seerrHydration.js'
import { seerrGenreBackdrop } from '../../utils/seerrGenreArt.js'
import { shuffled } from '../../utils/shuffled.js'
import {
  STREAMING_NETWORKS, MOVIE_STUDIOS, pickShortcutBackdrops, seerrBrowseTitle, seerrShortcuts,
} from '../../utils/seerrHomeRows.js'
import { isSupportedSlider, loadDiscoverSliders, loadSliderPage } from '../../utils/seerrSliders.js'
import * as settings from '../../state/settings.js'
import { onBrowseRefresh } from '../../state/browseCache.js'
import { checkSeerr, seerrState } from '../../state/seerr.js'
import { discoverItem, discoverSettings, filterDiscoverItems, openSeerrItem, openSeerrShortcut, seerrYear } from './seerrModels.js'
import { rowSettings, rowTypesOf } from '../../utils/homeRowTypes.js'

// The discover rows under a scrim, with the Search and Requests pills at the top right. The tile
// rows (shortcuts, genres, studios, networks) are DiscoverRow, and the title rows are Home's own rows
// and cards, in Home's style and sizes, with the info panel above them in Classic with the overlay on.
// Admin sliders come after the screen's own rows.
const LOCAL_ROW_LIMIT = 15

const buildRowConfigs = () => [
  { id: 'shortcuts', title: seerrBrowseTitle(), type: 'shortcut' },
  { id: 'recentRequests', title: $L('Recent Requests'), type: 'media' },
  { id: 'yourWatchlist', title: $L('Your Watchlist'), type: 'media', fetchFn: 'watchlist' },
  { id: 'recentlyAdded', title: $L('Recently Added'), type: 'media' },
  { id: 'trending', title: $L('Trending'), type: 'media', fetchFn: 'trending' },
  { id: 'popularMovies', title: $L('Popular Movies'), type: 'media', fetchFn: 'trendingMovies' },
  { id: 'genreMovies', title: $L('Movie Genres'), type: 'genre', mediaType: 'movie' },
  { id: 'upcomingMovies', title: $L('Upcoming Movies'), type: 'media', fetchFn: 'upcomingMovies' },
  { id: 'studios', title: $L('Studios'), type: 'studio' },
  { id: 'popularTv', title: $L('Popular Series'), type: 'media', fetchFn: 'trendingTv' },
  { id: 'genreTv', title: $L('Series Genres'), type: 'genre', mediaType: 'tv' },
  { id: 'upcomingTv', title: $L('Upcoming Series'), type: 'media', fetchFn: 'upcomingTv' },
  { id: 'networks', title: $L('Networks'), type: 'network' },
]

// Where the pills and the rows sit at 1920. The left rail moves everything in and lets the rows
// start higher.
const TOP_NAV_LAYOUT = { pillsTop: 139, rowsTop: 212, inset: 134, infoLeft: 107 }
const SIDEBAR_LAYOUT = { pillsTop: 47, rowsTop: 120, inset: 147, infoLeft: 160 }

// Tiles are 180 by 90 points at Medium on an 1150 point canvas and grow with the poster size.
const DP = 1920 / 1150
const discoverSizes = (posterSize) => {
  const scale = posterSizeScale(posterSize)
  return {
    tileWidth: 2 * Math.round(90 * DP * scale),
    tileHeight: Math.round(90 * DP * scale),
    logoInset: Math.round(16 * DP * scale),
  }
}

const SHORTCUT_ICONS = { movies: 'movie', series: 'tv', issues: 'report_problem_outlined', requests: 'playlistAddCheck' }

// A request becomes a title card. The id stays per request, since a title asked for twice keeps a
// card for each.
const requestToItem = (request) => {
  const media = request.media || {}
  return {
    id: media.tmdbId != null ? media.tmdbId : media.id,
    mediaType: request.type || media.mediaType,
    title: media.title || media.name,
    name: media.name || media.title,
    overview: media.overview,
    releaseDate: media.releaseDate,
    firstAirDate: media.firstAirDate,
    posterPath: media.posterPath,
    backdropPath: media.backdropPath,
    voteAverage: media.voteAverage,
    mediaInfo: media,
    _requestId: request.id,
    _requestStatus: request.status,
  }
}

const fetchPage = (config, page) => {
  switch (config.fetchFn) {
    case 'trending': return seerrApi.trending(page)
    case 'trendingMovies': return seerrApi.trendingMovies(page)
    case 'trendingTv': return seerrApi.trendingTv(page)
    case 'upcomingMovies': return seerrApi.upcomingMovies(page)
    case 'upcomingTv': return seerrApi.upcomingTv(page)
    case 'watchlist': return seerrApi.getWatchlist(page)
    case 'slider': return loadSliderPage(config.slider, page)
    default: return Promise.resolve(null)
  }
}

// The watchlist comes back bare and is filled in from each title's details.
const pageItems = (config, results = []) =>
  config.fetchFn === 'watchlist' ? hydrateWatchlistItems(results) : Promise.resolve(filterDiscoverItems(results))

const tileCards = (config, items, sizes) => {
  const step = sizes.tileWidth + 20
  return items.map((it, i) => {
    const base = { idx: i, x: i * step }
    if (config.type === 'shortcut') {
      return {
        ...base,
        key: it.key,
        kind: 'shortcut',
        art: it.backdrop ? seerrApi.getImageUrl(it.backdrop, 'w780') : '',
        icon: SHORTCUT_ICONS[it.key] || 'playlistAddCheck',
        name: it.name,
        nameFont: uiFont('bold'),
        shortcut: it.key,
      }
    }
    if (config.type === 'genre') {
      const art = seerrGenreBackdrop(it.id, it.backdrops)
      const name = String(it.name || '').toUpperCase()
      const room = sizes.tileWidth - 40
      const natural = textWidth(name, 23, 'bold') + 4.2 * name.length
      return {
        ...base,
        key: `g${it.id}`,
        kind: 'genre',
        art: art ? seerrApi.getImageUrl(art.path, art.size) : '',
        name,
        nameFont: fontFor(name, 'bold'),
        // A name too long for the tile shrinks to fit on one line.
        nameScale: natural > room ? room / natural : 1,
        genreId: it.id,
        genreName: it.name,
      }
    }
    return {
      ...base,
      key: `l${it.id}`,
      kind: 'logo',
      logo: seerrApi.getImageUrl('/' + it.logo, 'w780_filter(duotone,ffffff,bababa)'),
      inset: sizes.logoInset,
      entryId: it.id,
      entryName: it.name,
    }
  })
}

// The discover scrim, dark at the top, clearing a quarter of the way down, dark again from six
// tenths. It's laid on the backdrop and the page fill themselves.
// In the theme's scrim color, or a light theme's page, which its dark ink reads on.
const scrim = () => {
  const t = theme()
  const rgb = (t.isLight ? t.page : t.scrim).slice(0, 7)
  return { angle: Math.PI * 2, colors: ['cc', '54', 'de', 'de'].map((a) => hex(rgb + a)), stops: [0, 0.25, 0.6, 1] }
}

// The pill count stays for a minute across visits, so coming back doesn't refetch it.
let cachedBadge = { count: 0, at: 0 }
const BADGE_TTL_MS = 60000
const CHECK_GRACE = 300

export default function Discover(props) {
  const store = getStore()
  const [data, setData] = createSignal({})
  const [loadingRows, setLoadingRows] = createSignal({})
  const [sliderConfigs, setSliderConfigs] = createSignal([])
  const [loading, setLoading] = createSignal(true)
  const [enabled, setEnabled] = createSignal(true)
  const [authenticated, setAuthenticated] = createSignal(true)
  // The spinner waits CHECK_GRACE for the Seerr check, so an unconfigured setup doesn't flash it
  // before its notice, and then shows anyway.
  const [checked, setChecked] = createSignal(false)
  const [checkSlow, setCheckSlow] = createSignal(false)
  const [zone, setZone] = createSignal('rows')
  const [pillCur, setPillCur] = createSignal(0)
  const [rowIndex, setRowIndex] = createSignal(0)
  const [grows, setGrows] = createSignal({})
  const [backdrop, setBackdrop] = createSignal('')
  const [focusedItem, setFocusedItem] = createSignal(null)
  const [badge, setBadge] = createSignal(cachedBadge.count)
  const noticeFont = uiFont()
  const infoFont = uiFont()
  const my = { pages: {}, more: {}, curs: {}, checkTimer: null, alive: true }
  const rowNodes = {}
  let root
  onCleanup(() => {
    my.alive = false
    clearTimeout(my.checkTimer)
  })

  // Discover's rows look like Home's All rows.
  const s = createMemo(() => {
    const all = settings.all()
    return rowSettings(all, rowTypesOf(all), '')
  })
  const t = () => theme()
  const sidebar = () => navOnLeft()
  const layout = () => (sidebar() ? SIDEBAR_LAYOUT : TOP_NAV_LAYOUT)
  const modern = () => s().homeRowsStyle !== 'v1'
  const sizes = createMemo(() => discoverSizes(s().homeRowsPosterSize))
  // Rows are spaced the way Home spaces its own. Tile rows keep Classic padding in Modern, and
  // Expanded Rows keeps the margin Home gives a row.
  const spacing = createMemo(() => {
    const st = s()
    const expanded = st.fullScreenRows === true
    const classic = homeRowSpacing({ ...st, homeRowsStyle: 'v1' })
    return {
      media: expanded ? (modern() ? 26 : 30) : modern() ? homeRowSpacing(st) || 0 : classic,
      tile: expanded ? (modern() ? 26 : 30) : classic,
    }
  })
  // Home's own look, its rows starting where this screen's tiles do.
  const mediaLook = createMemo(() => {
    const base = homeLook(s())
    const inset = layout().inset
    return { ...base, left: sidebar(), inset, clipX: inset - base.pad, viewW: 1920 - (inset - base.pad), spacing: spacing().media }
  })
  const tileLook = createMemo(() => ({ inset: layout().inset, sizes: sizes(), leftNav: sidebar(), focus: t().focus, zoom: s().cardFocusZoom !== false }))
  const rowConfigs = createMemo(() => buildRowConfigs().concat(sliderConfigs()))
  // Each config's row, built again only when its items or the look change, never on a focus move.
  const built = {}
  const builtFor = (config, items, kind) => {
    const sig = `${kind}|${JSON.stringify(sizes())}|${JSON.stringify(spacing())}|${JSON.stringify(mediaLook())}|${!!my.more[config.id]}`
    const was = built[config.id]
    if (was && was.items === items && was.sig === sig) return was.row
    let row
    if (kind === 'tile') {
      row = { cards: tileCards(config, items, sizes()), h: 49 + sizes().tileHeight + 17, gap: spacing().tile }
    } else {
      const look = mediaLook()
      const set = discoverSettings(s())
      const shaped = shapeRow(
        { id: config.id, key: config.id, title: config.title, type: 'portrait', items: items.map(discoverItem), isSeerrRow: true, hasMore: !!my.more[config.id] },
        look,
        set,
      )
      const box = rowBox(shaped, look, set)
      // The box carries the space under the row.
      row = { ...shaped, box, h: box.h, gap: 0 }
    }
    built[config.id] = { items, sig, row }
    return row
  }
  const rows = createMemo(() => {
    const out = []
    const d = data()
    rowConfigs().forEach((config) => {
      const items = d[config.id]
      if (!items || !items.length) return
      const kind = config.type !== 'media' ? 'tile' : 'media'
      out.push({ ...builtFor(config, items, kind), key: config.id, i: out.length, kind, title: config.title, configId: config.id })
    })
    return out
  })
  // Each row's top down the list, with the room an open Modern card's text takes.
  const ys = createMemo(() => {
    let y = 0
    const g = grows()
    return rows().map((r) => {
      const at = y
      y += r.h + (g[r.key] || 0) + r.gap
      return at
    })
  })
  // Home puts the focused title's details over the rows only in Classic with the overlay on.
  const overlay = () => !modern() && s().homeRowOverlay !== false
  // The info panel holds a fixed 200px until a poster is focused.
  const listTop = () => {
    if (!overlay()) return layout().rowsTop
    return focusedItem() ? layout().pillsTop + 53 + 3 + 33 + 7 + 98 + 3 : 200
  }
  const listH = () => {
    const r = rows()
    const n = r.length
    if (!n) return 0
    const last = r[n - 1]
    return ys()[n - 1] + last.h + (grows()[last.key] || 0) + last.gap + 53
  }
  // The focused row's top lines up with the top of the list, and the first row sends the list
  // back to the start. Only the list scrolls, so nothing above it moves.
  const listScroll = () => {
    if (!rows()[rowIndex()] || rowIndex() === 0) return 0
    return Math.max(0, Math.min(ys()[rowIndex()], listH() - (1080 - listTop())))
  }
  // Only the rows near the screen are built, and each keeps its card when it comes back.
  const shownRows = createMemo(() => {
    if (loading()) return []
    const top = listScroll() - 1080
    const bottom = listScroll() + 2160
    return rows().filter((r) => ys()[r.i] + r.h > top && ys()[r.i] < bottom)
  })
  const list = keyed(shownRows, (r) => `${r.kind}|${r.key}`)
  const pills = createMemo(() => {
    const labels = [
      { id: 'search', label: $L('Search'), icon: 'search', badge: 0 },
      { id: 'requests', label: $L('Requests'), icon: 'moveToInboxOutlined', badge: badge() },
    ]
    let right = 1920 - 40
    const placed = []
    for (let i = labels.length - 1; i >= 0; i--) {
      const w = pillWidth(labels[i].label, labels[i].badge)
      right -= w
      placed.unshift({ ...labels[i], x: right, i })
      right -= 17
    }
    return placed
  })
  const showPills = () => !loading() && enabled() && authenticated()
  const notice = () => {
    if (!enabled()) return { a: $L('Seerr is not enabled.'), b: $L('Go to Settings to configure Seerr.') }
    if (!authenticated()) return { a: $L('Seerr is not authenticated.'), b: $L('Go to Settings to log in to Seerr.') }
    return null
  }
  const backdropSrc = () => (s().showHomeBackdrop !== false ? backdrop() : '')
  // The Classic info panel for the focused title, in 24, 14 and 12 point type.
  const info = createMemo(() => {
    const item = focusedItem()
    if (!overlay() || !item || !(item.title || item.name)) return null
    const title = item.title || item.name
    const rating = item.vote_average != null ? item.vote_average : item.voteAverage
    const type = item.media_type || item.mediaType
    const year = seerrYear(item)
    const meta = []
    let x = 0
    let star = -1
    if (year) {
      meta.push({ k: 'y', text: year, x, color: theme().os(0.7) })
      x += textWidth(year, 23) + 20
    }
    if (rating > 0) {
      const text = rating.toFixed(1)
      star = x
      meta.push({ k: 'r', text, x: x + 34, color: theme().os(0.7) })
      x += 34 + textWidth(text, 23) + 20
    }
    meta.push({ k: 't', text: type === 'tv' ? $L('Series') : $L('Movie'), x, color: theme().os(0.54) })
    return { title, titleFont: fontFor(title, 'bold'), overview: item.overview || '', overviewFont: fontFor(item.overview || ''), meta, star }
  })

  const loadBadge = async (userRead) => {
    if (Date.now() - cachedBadge.at < BADGE_TTL_MS) return setBadge(cachedBadge.count)
    const u = await userRead
    const perms = u && u.permissions
    let count = 0
    if (seerrApi.canManageRequests(perms)) count += await seerrApi.getRequestCount().then((c) => (c && c.pending) || 0).catch(() => 0)
    if (seerrApi.canManageIssues(perms)) count += await seerrApi.getIssueCount().then((c) => (c && c.open) || 0).catch(() => 0)
    cachedBadge = { count, at: Date.now() }
    if (my.alive) setBadge(count)
  }

  // The sliders a Seerr admin set up, two at a time after the screen's own rows. A missing or
  // failing endpoint leaves them out.
  const loadSliders = async () => {
    let sliders
    try {
      sliders = (await loadDiscoverSliders({ force: true })).filter(isSupportedSlider)
    } catch (e) {
      return
    }
    if (!sliders.length || !my.alive) return
    setSliderConfigs(sliders.map((slider) => ({ id: `slider-${slider.id}`, title: slider.title, type: 'media', fetchFn: 'slider', slider })))
    for (let i = 0; i < sliders.length; i += 2) {
      const group = sliders.slice(i, i + 2)
      const pages = await Promise.all(group.map((slider) => loadSliderPage(slider, 1).catch(() => null)))
      if (!my.alive) return
      const next = { ...data() }
      group.forEach((slider, n) => {
        const page = pages[n]
        if (!page) return
        const id = `slider-${slider.id}`
        next[id] = filterDiscoverItems(page.results)
        my.pages[id] = 1
        my.more[id] = page.totalPages > 1
      })
      setData(next)
    }
  }

  const load = async () => {
    my.checkTimer = setTimeout(() => setCheckSlow(true), CHECK_GRACE)
    const seerr = await checkSeerr(!seerrState().available)
    clearTimeout(my.checkTimer)
    if (!my.alive) return
    setEnabled(!!seerr.enabled)
    setAuthenticated(!!seerr.authenticated)
    setChecked(true)
    if (!seerr.available) {
      setLoading(false)
      return
    }
    // The badge and the rows read the same account.
    const userRead = seerrApi.getUser().catch(() => null)
    loadBadge(userRead)
    const empty = { results: [] }
    try {
      // The status call's account, with the API's own answer filling in the rest.
      const apiUser = await userRead
      const contextId = seerr.user && seerr.user.seerrUserId
      const currentUser = contextId ? { id: contextId, ...apiUser } : apiUser
      const perms = currentUser && currentUser.permissions
      const { PERMISSIONS, hasPermission } = seerrApi
      const canViewAllRequests = hasPermission(perms, PERMISSIONS.MANAGE_REQUESTS) || hasPermission(perms, PERMISSIONS.REQUEST_VIEW)
      // Seerr's API leaves this permission for its own pages to check, so it's checked here too.
      const canViewRecentlyAdded = perms == null || hasPermission(perms, PERMISSIONS.RECENT_VIEW)
      const [requestsData, watchlistData, recentlyAddedData, trendingData, moviesData, tvData, genreMovies, genreTv, upMovies, upTv] = await Promise.all([
        (currentUser && currentUser.id) || canViewAllRequests
          ? seerrApi.getRecentRequests(canViewAllRequests ? null : currentUser.id, LOCAL_ROW_LIMIT).catch(() => empty)
          : empty,
        seerrApi.getWatchlist(1).catch(() => empty),
        canViewRecentlyAdded ? seerrApi.getRecentlyAdded(LOCAL_ROW_LIMIT).catch(() => empty) : empty,
        seerrApi.trending(1).catch(() => empty),
        seerrApi.trendingMovies(1).catch(() => empty),
        seerrApi.trendingTv(1).catch(() => empty),
        seerrApi.getGenreSliderMovies().catch(() => []),
        seerrApi.getGenreSliderTv().catch(() => []),
        seerrApi.upcomingMovies(1).catch(() => empty),
        seerrApi.upcomingTv(1).catch(() => empty),
      ])
      const [requests, watchlist, recentlyAdded] = await Promise.all([
        hydrateRequestMediaItems((requestsData.results || []).filter((r) => r && r.media && r.media.tmdbId)),
        hydrateWatchlistItems(watchlistData.results || []),
        hydrateRecentlyAddedItems(recentlyAddedData.results || []),
      ])
      const trending = filterDiscoverItems(trendingData.results)
      // Shuffled once per load, so the tiles keep their stills until the next one.
      const shortcuts = seerrShortcuts().filter((sc) => sc.key !== 'discover')
      const backdrops = pickShortcutBackdrops(shortcuts, shuffled(trending))
      if (!my.alive) return
      // Said before the rows are built, since a row with more to read asks for it near its end.
      const paged = { yourWatchlist: watchlistData, trending: trendingData, popularMovies: moviesData, popularTv: tvData, upcomingMovies: upMovies, upcomingTv: upTv }
      Object.keys(paged).forEach((id) => {
        my.pages[id] = 1
        my.more[id] = (paged[id].totalPages || 1) > 1
      })
      setData({
        shortcuts: shortcuts.map((sc) => ({ key: sc.key, name: sc.name(), backdrop: backdrops[sc.key] })),
        recentRequests: requests.map(requestToItem),
        yourWatchlist: watchlist,
        recentlyAdded,
        trending,
        popularMovies: filterDiscoverItems(moviesData.results),
        genreMovies: genreMovies || [],
        upcomingMovies: filterDiscoverItems(upMovies.results),
        studios: MOVIE_STUDIOS,
        popularTv: filterDiscoverItems(tvData.results),
        genreTv: genreTv || [],
        upcomingTv: filterDiscoverItems(upTv.results),
        networks: STREAMING_NETWORKS,
      })
    } catch (e) {
      console.error('[seerr] discover failed', e)
    }
    batch(() => {
      setLoading(false)
      setRowIndex(0)
      setZone('rows')
    })
    setTimeout(() => my.alive && props.page.active() && focusZone(), 0)
    loadSliders()
  }

  const configOf = (row) => row && rowConfigs().find((c) => c.id === row.configId)
  const onRowMore = async (i) => {
    const config = configOf(rows()[i])
    if (!config || !config.fetchFn || !my.more[config.id] || loadingRows()[config.id]) return
    setLoadingRows({ ...loadingRows(), [config.id]: true })
    try {
      const nextPage = (my.pages[config.id] || 1) + 1
      const page = await fetchPage(config, nextPage)
      if (page && my.alive) {
        const fresh = await pageItems(config, page.results || [])
        const have = {}
        const current = data()[config.id] || []
        current.forEach((it) => {
          have[`${it.mediaType}-${it.id}`] = true
        })
        my.pages[config.id] = nextPage
        my.more[config.id] = nextPage < (page.totalPages || 1)
        setData({ ...data(), [config.id]: current.concat(fresh.filter((it) => !have[`${it.mediaType}-${it.id}`])) })
      }
    } catch (e) {
      console.error(`[seerr] more for ${config.id} failed`, e)
    }
    if (my.alive) setLoadingRows({ ...loadingRows(), [config.id]: false })
  }
  const onRowGrow = (i, h) => {
    const r = rows()[i]
    if (!r || (grows()[r.key] || 0) === h) return
    setGrows({ ...grows(), [r.key]: h })
  }
  // The row that takes focus, or null when the page keeps it (the pills, or nothing to show yet).
  const zoneNode = () => {
    if (loading() || !enabled() || !authenticated() || zone() === 'pills') return null
    const row = rows()[rowIndex()]
    return (row && rowNodes[row.key]) || null
  }
  const focusZone = (fresh = false) => {
    const el = zoneNode()
    if (el && fresh && settings.get('rememberRowCard') === false && el.focusIndex) el.focusIndex(0)
    if (el) el.setFocus()
    else if (root) root.setFocus()
  }
  const onRowFocus = (i, card) => {
    setRowIndex(i)
    const row = rows()[i]
    if (!row) return
    // A tile takes the last card's picture away.
    if (row.kind === 'tile') {
      my.curs[row.key] = card.idx
      batch(() => {
        setFocusedItem(null)
        setBackdrop('')
      })
      return
    }
    const item = card.raw._source
    const path = item && (item.backdrop_path || item.backdropPath)
    batch(() => {
      // Only the info panel shows the focused title.
      if (overlay()) setFocusedItem(item)
      setBackdrop(path ? seerrApi.getImageUrl(path, 'w1280') : '')
    })
  }
  const onRowSelect = (i, card) => {
    const row = rows()[i]
    if (!row) return
    if (row.kind !== 'tile') return openSeerrItem(router, card.raw._source)
    const config = configOf(row)
    if (card.kind === 'shortcut') return openSeerrShortcut(router, card.shortcut)
    if (card.kind === 'genre') return router.to(`/seerr/browse/genre/${config.mediaType}/${card.genreId}`, { name: card.genreName })
    if (config.type === 'studio') return router.to(`/seerr/browse/studio/movie/${card.entryId}`, { name: card.entryName })
    router.to(`/seerr/browse/network/tv/${card.entryId}`, { name: card.entryName })
  }
  const openPill = (id) => {
    if (id === 'search') router.to('/search', { preferRequests: true })
    else router.to('/seerr/requests', { tab: 'requests' })
  }

  createEffect(on(props.page.active, (a) => a && (store.navSection = 'seerr')))
  onMount(() => {
    store.navSection = 'seerr'
    focusZone()
    load()
    const off = onBrowseRefresh((detail) => detail.seerr && my.alive && load())
    onCleanup(off)
  })

  const L = layout
  return (
    <view
      ref={root}
      width={1920}
      height={1080}
      color={theme().page}
      linearGradient={scrim()}
      // The row the Magic Remote's cursor focuses becomes the current one (app/pointer.js).
      onPointerFocus={(n) => {
        for (let p = n; p; p = p.parent) {
          const at = rows().findIndex((r) => rowNodes[r.key] === p)
          if (at < 0) continue
          batch(() => {
            setZone('rows')
            setRowIndex(at)
          })
          focusZone()
          return true
        }
        return false
      }}
      forwardFocus={() => {
        const el = zoneNode()
        if (!el) return false
        el.setFocus()
        return true
      }}
      onUp={() => {
        if (zone() === 'pills') return focusNav()
        if (rowIndex() > 0) {
          setRowIndex(rowIndex() - 1)
          focusZone(true)
          return true
        }
        // The pills sit between the rows and the nav, and Up lands on Requests.
        if (showPills()) {
          batch(() => {
            setZone('pills')
            setPillCur(pills().length - 1)
          })
          focusZone()
          return true
        }
        return focusNav()
      }}
      onDown={() => {
        if (zone() === 'pills') {
          batch(() => {
            setZone('rows')
            setRowIndex(0)
          })
          focusZone()
        } else if (rowIndex() < rows().length - 1) {
          setRowIndex(rowIndex() + 1)
          focusZone(true)
        }
        return true
      }}
      onLeft={() => {
        if (zone() === 'pills' && pillCur() > 0) {
          setPillCur(pillCur() - 1)
          return true
        }
        if (sidebar()) return focusNav()
        return true
      }}
      onRight={() => {
        if (zone() === 'pills' && pillCur() < pills().length - 1) setPillCur(pillCur() + 1)
        return true
      }}
      onEnter={() => {
        if (zone() === 'pills' && showPills()) openPill(pills()[pillCur()].id)
        return true
      }}
      onBack={() => {
        // Back on a scrolled list returns it to the first row before it leaves.
        if (zone() === 'rows' && rowIndex() > 0) {
          setRowIndex(0)
          focusZone()
          return true
        }
        return false
      }}
    >
      <view width={1920} height={1080}>
        <BackdropLayer url={backdropSrc()} blur={s().backdropBlurHome} scrim="#00000000" settleMs={FOCUS_SETTLE_MS} fadeWhileMovingMs={FOCUS_MOVING_FADE_MS} />
        <Show when={backdropSrc()}>
          <view width={1920} height={1080} color="#00000000" linearGradient={scrim()} />
        </Show>
      </view>

      <view>
        <Show when={info()}>
          {(nf) => (
            <view>
              <text
                x={L().infoLeft}
                y={L().pillsTop + cssShift(40)}
                fontFamily={nf().titleFont}
                fontSize={40}
                lineHeight={53}
                maxWidth={1840 - L().infoLeft}
                maxLines={1}
                color={theme().onSurface}
              >
                {nf().title}
              </text>
              <text
                x={L().infoLeft}
                y={L().pillsTop + 96 + cssShift(20)}
                fontFamily={nf().overviewFont}
                fontSize={20}
                lineHeight={28}
                maxWidth={1840 - L().infoLeft}
                maxLines={3}
                color={theme().os(0.8)}
              >
                {nf().overview}
              </text>
              <For each={nf().meta}>
                {(mt) => (
                  <text x={L().infoLeft + mt.x} y={L().pillsTop + 56 + cssShift(23)} fontFamily={infoFont} fontSize={23} lineHeight={33} color={mt.color}>
                    {mt.text}
                  </text>
                )}
              </For>
              <Show when={nf().star >= 0}>
                <view x={L().infoLeft + nf().star} y={L().pillsTop + 59} width={27} height={27} src="icons/star.webp" color="#ff9800ff" />
              </Show>
            </view>
          )}
        </Show>
      </view>

      <view y={listTop()} width={1920} height={1080 - listTop()} clipping>
        <view y={-listScroll()} width={1920} height={Math.max(1080, listH())}>
          <For each={list.keys()}>
            {(k) => {
              const r = list.item(k)
              const key = r().key
              let mine
              const keep = (n) => (mine = rowNodes[key] = n)
              onCleanup(() => rowNodes[key] === mine && delete rowNodes[key])
              const rowAt = () => r().i
              return r().kind === 'media' ? (
                <MediaRow
                  ref={keep}
                  startIndex={my.curs[key] || 0}
                  y={ys()[r().i] || 0}
                  row={r()}
                  box={r().box}
                  look={mediaLook()}
                  leftNav={sidebar()}
                  onRowFocus={(card) => rowAt() === rowIndex() && onRowFocus(rowAt(), card)}
                  onRowCur={(k, index) => (my.curs[key] = index)}
                  onRowSelect={(card) => onRowSelect(rowAt(), card)}
                  onRowLoadMore={() => onRowMore(rowAt())}
                  onRowGrow={(k, h) => onRowGrow(rowAt(), h)}
                />
              ) : (
                <DiscoverRow
                  ref={keep}
                  startIndex={my.curs[key] || 0}
                  y={ys()[r().i] || 0}
                  row={{ ...r(), loading: !!loadingRows()[key] }}
                  rowIndex={r().i}
                  look={tileLook()}
                  onRowFocus={onRowFocus}
                  onRowSelect={onRowSelect}
                  onRowMore={onRowMore}
                />
              )
            }}
          </For>
        </view>
      </view>

      <view
        // The Magic Remote's cursor focuses a pill, and OK then opens it (app/pointer.js).
        onPointerChildOver={(i) => {
          if (zone() !== 'pills') {
            setZone('pills')
            focusZone()
          }
          if (pillCur() !== i) setPillCur(i)
        }}
      >
        <Show when={showPills()}>
          <For each={pills()}>
            {(p) => (
              <SeerrPill
                x={p.x}
                y={L().pillsTop}
                label={p.label}
                icon={p.icon}
                badge={p.badge}
                focused={zone() === 'pills' && pillCur() === p.i}
                ring={t().focus}
              />
            )}
          </For>
        </Show>
      </view>
      <view>
        <Show when={loading() && enabled() && authenticated() && (checked() || checkSlow())}>
          <Spinner x={924} y={504} size={72} />
        </Show>
      </view>
      <view>
        <Show when={notice()}>
          {(n) => (
            <view>
              <text x={960} y={532 - 41 + cssShift(24)} mountX={0.5} fontFamily={noticeFont} fontSize={24} lineHeight={33} color={theme().os(0.7)}>
                {n().a}
              </text>
              <text x={960} y={532 + 8 + cssShift(24)} mountX={0.5} fontFamily={noticeFont} fontSize={24} lineHeight={33} color={theme().os(0.7)}>
                {n().b}
              </text>
            </view>
          )}
        </Show>
      </view>
    </view>
  )
}
