import $L from '../../services/i18n.js'
import { For, Show, batch, createEffect, on, onCleanup, onMount } from 'solid-js'
import Grid from '../../ui/components/Grid.jsx'
import Keyboard from '../../ui/components/Keyboard.jsx'
import Spinner from '../../ui/components/Spinner.jsx'
import Chrome from '../../ui/components/library/Chrome.jsx'
import LibraryPanel from '../../ui/components/library/LibraryPanel.jsx'
import LibraryTile from '../../ui/components/library/LibraryTile.jsx'
import FocusedInfo from '../../ui/components/library/FocusedInfo.jsx'
import BackdropLayer from '../../ui/components/shell/BackdropLayer.jsx'
import { Kept, keyed } from '../../ui/components/library/pageKit.js'
import { libraryChrome } from '../../ui/components/library/libraryChrome.js'
import { focusMs, slideMs } from '../../ui/components/library/motion.js'
import { fitText, fontsReady } from '../../ui/components/library/measure.js'
import { goHome } from '../../ui/components/library/goHome.js'
import { openNativeInput, usesNativeKeyboard } from '../../ui/components/account/nativeInput.js'
import { displayFont, displaySpacing, fontFor, hasDisplayFace, uiFont } from '../../ui/text.js'
import { shadowColor, theme } from '../../ui/theme.js'
import { reactive } from '../../state/reactive.js'
import { getStore } from '../../state/store.js'
import { router } from '../../app/router.js'
import * as seerrApi from '../../services/seerrApi.js'
import { getFromStorage, saveToStorage } from '../../services/storage.js'
import { libraryPosterSize } from '../../utils/gridChrome.js'
import { pickStyleLibrary } from '../../utils/styleLibrary.js'
import {
  buildSeerrDiscoverParams, filterSearchResults, filterTitlesByName, getSeerrMinRatingOptions, getSeerrMinVoteOptions,
  getSeerrReleaseOptions, getSeerrRuntimeOptions, getSeerrSortOptions, getSeerrTvStatusOptions, hasSeerrDiscoverFilters,
  mergeTitles,
} from '../../utils/seerrBrowseFilters.js'
import * as settings from '../../state/settings.js'
import { checkSeerr } from '../../state/seerr.js'
import { openSeerrItem } from './seerrModels.js'
import { matchesBrowseFilters, statusLabel, yearOf } from './browseGrid.js'
import { IMAGE_TYPE_OPTIONS, displayPanelRows, gridMetrics } from '../Library/libraryModel.js'

// Every title of a genre, studio, network or keyword (or all movies or series), in the Library's own
// frame: its header in the Library Style, the focused title, its grid and its dialogs. The cards are
// laid out by the movies library's settings, or the shows library's for series, and Display writes
// back to them. The nav stays hidden here.
const MAX_PAGES = 25
// A page is read on until the status filter has this many more to show, at most this many pages at a time.
const MIN_MATCHES = 10
const MAX_PAGES_PER_SCAN = 6
// A search of Seerr reads this many pages, a hundred titles, once typing has paused.
const SEARCH_PAGES = 5
const SEARCH_DELAY_MS = 400
const GRID_INSET = 174
const STATUS_FILTERS = [
  { key: 'all', label: () => $L('All') },
  { key: 'available', label: () => $L('Available') },
  { key: 'requested', label: () => $L('Requested') },
]
const NO_FILTERS = { genreIds: [], tvStatuses: [], language: '', minRating: '', minVotes: '', runtime: '', released: '' }
// What a title's dot says: in the library, partly there, or on its way.
const DOTS = { 5: 'available', 4: 'available', 3: 'downloading' }

export default function Browse(props) {
  const store = getStore()
  const st = reactive({
    controls: [], texts: [], boxes: [], cards: [], opts: {}, cols: 1, tileW: 0, tileH: 0, horizontal: false,
    gridX: 87, viewTop: 316, gridW: 1746, viewH: 754, infoX: 87, infoY: -1, loading: true, emptyText: '',
    panel: '', panelTitle: '', panelRows: [], keyboard: false, focusedItem: null, backdrop: '',
  })
  const my = {
    gen: 0, items: [], page: 1, totalPages: 1, total: 0, pending: null, zone: 'chrome', alive: true, ready: false, landed: false,
    mt: 'movie', sortBy: 'popularity.desc', status: 'all', filters: { ...NO_FILTERS }, query: '', hits: null, searchGen: 0,
    genres: [], languages: [], optionsRequested: false, open: null, opener: 'sort', layoutId: 'seerr-browse',
    imageSize: null, imageType: 'poster', direction: 'vertical', cardText: null, metrics: null,
  }
  let chromeRef = null
  let grid = null
  let panelRef = null
  let kb = null
  let searchTimer = null
  let backdropTimer = null
  onCleanup(() => {
    my.alive = false
    clearTimeout(searchTimer)
    clearTimeout(backdropTimer)
  })
  const texts = keyed(() => st.texts, (t) => t.k)
  const boxes = keyed(() => st.boxes, (b) => b.k)
  const emptyFont = uiFont()

  const title = () => {
    if (props.name) return props.name
    if (props.kind === 'all') return props.mediatype === 'tv' ? $L('Series') : $L('Movies')
    return $L('Browse')
  }
  const routeId = () => Number(props.itemid) || props.itemid
  // Seerr can search a genre or a plain Movies or TV Shows browse. A studio, network or keyword can't be
  // searched inside, so there the search narrows the titles that have loaded.
  const searchesSeerr = () => props.kind === 'genre' || props.kind === 'all'
  const searching = () => !!my.query.trim() && searchesSeerr()
  const style = () => {
    const s = settings.get('libraryStyle')
    return s === 'modern' || s === 'docked' ? s : 'classic'
  }
  const size = () => my.imageSize || libraryPosterSize(settings.all(), false)
  const showText = () => (my.cardText ? my.cardText !== 'off' : settings.get('libraryCardTitles') !== false)

  const matching = (list) => list.filter((e) => matchesBrowseFilters(e, my.status, ''))
  // The pages read so far that pass the filters, and what the grid shows: those, or a search's own hits.
  const loaded = () => matching(searching() ? my.items : filterTitlesByName(my.items, my.query))
  const shown = () => (searching() ? matching(my.hits || []) : loaded())
  // A card is made once per title, until the grid's shape changes.
  let cache = new WeakMap()
  const cardFor = (e, i) => {
    const had = cache.get(e)
    if (had && had.idx === i) return had
    const m = my.metrics
    const name = fitText(e.title || e.name || '', 19, 'bold', m.cardW)
    const year = yearOf(e)
    const line = [year.length === 4 ? year : null, e.voteAverage > 0 ? '★ ' + e.voteAverage.toFixed(1) : null].filter(Boolean).join('  ')
    const wide = my.imageType !== 'poster' && e.backdropPath
    const path = wide ? e.backdropPath : e.posterPath
    const dot = DOTS[e.mediaInfo && e.mediaInfo.status]
    const card = {
      key: `${e.mediaType || my.mt}-${e.id}-${i}`, idx: i, raw: e,
      image: path ? seerrApi.getImageUrl(path, wide ? 'w500' : 'w300') : '',
      icon: 'lib_movie', title: name, titleFont: fontFor(name, 'bold'),
      // Roboto's atlas has no star, which the web face draws.
      subtitle: line, subtitleFont: 'roboto-web',
      dot: dot ? theme().status[dot] : '', fav: false, played: false, clip: null,
    }
    cache.set(e, card)
    return card
  }

  const activeSort = () => getSeerrSortOptions(my.mt).find((o) => my.sortBy.indexOf(o.key + '.') === 0)
  const filterCount = () => {
    const f = my.filters
    return f.genreIds.length + f.tvStatuses.length + [f.language, f.minRating, f.minVotes, f.runtime, f.released].filter(Boolean).length + (my.status === 'all' ? 0 : 1)
  }
  const countShown = () => (my.query.trim() || my.status !== 'all' ? shown().length : my.total || my.items.length)

  // The header, and where the focused title and the grid go, for the Library Style in use.
  const chrome = () => {
    const name = title()
    const face = hasDisplayFace()
    const sort = activeSort()
    const count = filterCount()
    const c = libraryChrome({
      style: style(),
      title: name,
      titleFont: face ? displayFont('bold', name) : fontFor(name, 'regular'),
      titleFace: face ? displayFont('bold') : null,
      titleSpacing: displaySpacing(),
      count: countShown(),
      crumbs: null,
      query: my.query,
      placeholder: $L('Search these titles...'),
      info: settings.get('showMediaDetailsOnLibraryPage') !== false,
      letters: false,
      group: false,
      shuffle: false,
      show: true,
      showTitle: $L('Filters'),
      settings: true,
      sortLabel: sort ? sort.label : '',
      ascending: /\.asc$/.test(my.sortBy),
      showLabel: count ? String(count) : $L('All'),
      displayLabel: (IMAGE_TYPE_OPTIONS.find((o) => o.key === my.imageType) || IMAGE_TYPE_OPTIONS[0]).label(),
      ms: focusMs(150),
    })
    const search = st.keyboard && c.controls.find((x) => x.id === 'search')
    if (search) {
      search.held = true
      if (!my.query) search.label = ''
    }
    batch(() => {
      st.controls = c.controls
      st.texts = c.texts
      st.boxes = c.boxes
      st.gridX = c.gridX
      st.infoX = c.infoX
      st.infoY = c.infoY
    })
    return c
  }
  const layout = () => {
    const gridW = 1920 - GRID_INSET - (style() === 'docked' ? 420 : 0)
    // The header's height says where the grid starts.
    const c = chrome()
    const viewH = 1080 - c.gridTop - 20
    const horizontal = my.direction === 'horizontal'
    const text = showText()
    const m = gridMetrics({ imageType: my.imageType, size: size(), gridWidth: gridW, viewH, showText: text, hasSubtitles: true, horizontal })
    my.metrics = m
    cache = new WeakMap()
    const t = theme()
    batch(() => {
      st.gridW = gridW
      st.viewTop = c.gridTop + 10
      st.viewH = viewH
      st.cols = m.cols
      st.tileW = m.tileW
      st.tileH = m.tileH
      st.horizontal = horizontal
      st.opts = {
        cellW: m.tileW, cellH: m.tileH, padX: m.padX, padY: m.padY, cardW: m.cardW, cardH: m.cardH, posterH: m.posterH,
        showText: text, ms: focusMs(200), slide: slideMs(200), artBg: t.os(0.05), mutedIcon: t.os(0.3), favY: 8,
        boldFont: uiFont('bold'), watchedBg: t.badgeWatched, onBadge: t.onBadge, onMark: t.onMark, loadingBg: t.os(0.07),
        titleColor: t.onSurface, subColor: t.accentTitles ? t.accentSecondary : t.os(0.6),
        ...(t.edgeGlow ? { glow: { color: shadowColor(t.accentA(0.35)), x: 0, y: 0, blur: 12, spread: 0 } } : {}),
      }
    })
  }
  const redraw = () => {
    if (!my.ready || !my.alive) return
    batch(() => {
      const cards = shown().map(cardFor)
      st.cards = cards
      // The header and backdrop don't keep a title that a filter or search has taken off the grid.
      const at = st.focusedItem && st.focusedItem.Id
      if (at && !cards.some((c) => `seerr-${my.mt}-${c.raw.id}` === at)) {
        clearTimeout(backdropTimer)
        st.focusedItem = null
        st.backdrop = ''
      }
      const waiting = searching() && my.hits === null
      st.emptyText = !st.loading && !waiting && !st.cards.length ? $L('No items found') : ''
      chrome()
    })
  }

  const fetchPage = (page) => {
    const params = {
      page,
      sortBy: my.sortBy,
      ...buildSeerrDiscoverParams({ routeGenreId: props.kind === 'genre' ? routeId() : undefined, ...my.filters }),
    }
    if (props.kind === 'studio') params.studio = routeId()
    if (props.kind === 'network') params.network = routeId()
    if (props.kind === 'keyword') params.keywords = routeId()
    return seerrApi.discoverFiltered(my.mt, params)
  }
  // Reads on from a page until there are enough more titles to show. One run reads at a time, and a
  // run replaced by a newer load adds nothing.
  const readPages = async (from) => {
    if (my.pending) return
    const gen = my.gen
    const run = (my.pending = {})
    const wanted = loaded().length + MIN_MATCHES
    try {
      for (let page = from; page < from + MAX_PAGES_PER_SCAN && page <= MAX_PAGES; page++) {
        const result = await fetchPage(page)
        if (gen !== my.gen || !my.alive) return
        my.items = mergeTitles(my.items, result.results || [], my.mt)
        my.page = page
        my.totalPages = result.totalPages || 1
        my.total = result.totalResults || 0
        if (page >= my.totalPages || loaded().length >= wanted) break
        redraw()
      }
    } catch (e) {
      console.error('[seerr] browse failed', e)
    }
    if (my.pending !== run || !my.alive) return
    my.pending = null
    st.loading = false
    redraw()
    land()
  }
  const loadMore = () => {
    // A search of Seerr is its own list, which has no more pages to read.
    if (searching() || st.loading) return
    if (my.page < my.totalPages && my.page < MAX_PAGES) readPages(my.page + 1)
  }
  const reload = () => {
    my.gen++
    my.pending = null
    my.items = []
    my.page = 1
    my.totalPages = 1
    my.total = 0
    if (grid) grid.reset()
    batch(() => {
      st.loading = true
      st.cards = []
      st.emptyText = ''
      st.focusedItem = null
      st.backdrop = ''
    })
    redraw()
    readPages(1)
  }
  // The first load puts focus on the first title, unless the viewer has moved or opened something.
  const land = () => {
    if (my.landed || st.panel || st.keyboard) return
    my.landed = true
    if (st.cards.length) my.zone = 'grid'
    focusZone()
  }

  const focusZone = () => {
    // A page kept under another one never takes focus from it.
    if (!props.page.active()) return
    if (st.keyboard) {
      if (kb && my.kbOverlay) kb.setFocus()
      return
    }
    if (st.panel && panelRef) return panelRef.setFocus()
    if (my.zone === 'grid' && grid && st.cards.length) return grid.setFocus()
    my.zone = 'chrome'
    if (chromeRef) chromeRef.setFocus()
  }
  const toChrome = () => {
    if (!chromeRef) return
    my.landed = true
    chromeRef.selectGroup(style() === 'docked' ? 'dock' : style() === 'modern' ? 'bar' : 'toolbar')
    my.zone = 'chrome'
    focusZone()
  }
  const toGrid = () => {
    if (!st.cards.length) return
    my.landed = true
    my.zone = 'grid'
    focusZone()
  }

  const showFocused = (e) => {
    const year = yearOf(e)
    batch(() => {
      st.focusedItem = {
        Id: `seerr-${my.mt}-${e.id}`,
        Name: e.title || e.name || '',
        Type: my.mt === 'tv' ? 'Series' : 'Movie',
        ProductionYear: year.length === 4 ? Number(year) : undefined,
        CommunityRating: e.voteAverage > 0 ? e.voteAverage : undefined,
        Availability: statusLabel(e.mediaInfo && e.mediaInfo.status) || undefined,
      }
      st.backdrop = settings.get('showHomeBackdrop') !== false && e.backdropPath ? seerrApi.getImageUrl(e.backdropPath, 'w1280') : ''
    })
  }
  const onGridFocus = (card) => {
    clearTimeout(backdropTimer)
    backdropTimer = setTimeout(() => card.raw && showFocused(card.raw), 150)
    if (card.idx >= st.cards.length - 8) loadMore()
  }
  const openItem = (e) => {
    if (!e) return
    // Only the id and type go along, so the title opens on its Seerr page.
    openSeerrItem(router, { id: e.id, mediaType: e.media_type || e.mediaType || (e.title ? 'movie' : 'tv') })
  }

  const searchSeerr = async (typedText, gen) => {
    let hits = []
    try {
      for (let page = 1; page <= SEARCH_PAGES; page++) {
        const result = await seerrApi.search(typedText, page)
        if (gen !== my.searchGen || !my.alive) return
        const found = filterSearchResults(result && result.results, { mediaType: my.mt, genreId: props.kind === 'genre' ? routeId() : null })
        hits = mergeTitles(hits, found, my.mt)
        if (page >= ((result && result.totalPages) || 1)) break
      }
    } catch (e) {
      console.error('[seerr] browse search failed', e)
    }
    if (gen !== my.searchGen || !my.alive) return
    my.hits = hits
    redraw()
  }
  const typed = (next) => {
    if (next === my.query) return
    my.query = next
    my.hits = null
    const gen = ++my.searchGen
    clearTimeout(searchTimer)
    if (grid) grid.reset()
    redraw()
    const text = next.trim()
    if (!text) return
    if (searchesSeerr()) searchTimer = setTimeout(() => searchSeerr(text, gen), SEARCH_DELAY_MS)
    // The loaded titles are all this search can see, so it reads on for more of them.
    else if (shown().length < MIN_MATCHES) searchTimer = setTimeout(loadMore, SEARCH_DELAY_MS)
  }
  const openKeyboard = () => {
    st.keyboard = true
    if (usesNativeKeyboard()) {
      my.kbOverlay = false
      chrome()
      const field = chromeRef && chromeRef.find('search')
      const opened = openNativeInput({
        value: my.query,
        rect: field ? { x: field.x, y: field.y, w: field.w, h: field.h } : { x: 760, y: 12, w: 400, h: 66 },
        onChange: typed,
        onClose: (submitted, key) => {
          closeKeyboard()
          if ((key === 'up' || key === 'down') && chromeRef) chromeRef.move(key)
        },
      })
      if (!opened) closeKeyboard()
      return
    }
    my.kbOverlay = true
    chrome()
    kb.open({ value: my.query })
    kb.setFocus()
  }
  const closeKeyboard = () => {
    if (!st.keyboard) return
    st.keyboard = false
    chrome()
    focusZone()
  }

  // The genre and language lists are only read once the filters open.
  const loadFilterOptions = async () => {
    if (my.optionsRequested) return
    my.optionsRequested = true
    // A genre screen is already in its genre, so it has no list of genres to pick.
    const [genres, languages] = await Promise.all([
      props.kind === 'genre' ? [] : (my.mt === 'tv' ? seerrApi.getGenreSliderTv() : seerrApi.getGenreSliderMovies()).catch(() => []),
      seerrApi.getLanguages().catch(() => []),
    ])
    if (!my.alive) return
    my.genres = (Array.isArray(genres) ? genres : []).filter((g) => g && g.id !== undefined && g.name)
    my.languages = (Array.isArray(languages) ? languages : [])
      .filter((l) => l && l.iso_639_1)
      .map((l) => ({ code: l.iso_639_1, name: l.english_name || l.name || l.iso_639_1 }))
      .sort((a, b) => a.name.localeCompare(b.name))
    if (st.panel === 'sort') st.panelRows = sortRows()
  }
  const sortRows = () => {
    const rows = []
    const f = my.filters
    const section = (key, label, summary, body) => {
      const open = my.open === key
      rows.push({ kind: 'section', id: 'section-' + key, key, label, summary, open, rows: open ? body() : null })
    }
    const sort = activeSort()
    section('sort', $L('Sort By'), sort ? sort.label : null, () => getSeerrSortOptions(my.mt).map((o) => {
      const active = my.sortBy.indexOf(o.key + '.') === 0
      return { kind: 'radio', id: `sort:${o.key}`, label: o.label, selected: active, arrow: active ? (/\.asc$/.test(my.sortBy) ? 'lib_arrow_up' : 'lib_arrow_down') : '' }
    }))
    const status = STATUS_FILTERS.find((o) => o.key === my.status)
    section('show', $L('Show'), my.status === 'all' ? null : status.label(), () =>
      STATUS_FILTERS.map((o) => ({ kind: 'radio', id: `show:${o.key}`, label: o.label(), selected: my.status === o.key })))
    const checks = (key, label, options) => section(key, label, f[key].length ? String(f[key].length) : null, () =>
      options.map((o) => ({ kind: 'check', id: `${key}:${o.key}`, label: o.label, checked: f[key].indexOf(o.key) >= 0 })))
    if (my.genres.length) checks('genreIds', $L('Genres'), my.genres.map((g) => ({ key: g.id, label: g.name })))
    if (my.mt === 'tv') checks('tvStatuses', $L('Series Status'), getSeerrTvStatusOptions())
    const radios = (key, label, options) => {
      const picked = options.find((o) => o.key === f[key])
      section(key, label, f[key] && picked ? picked.label : null, () =>
        options.map((o) => ({ kind: 'radio', id: `${key}:${o.key}`, label: o.label, selected: f[key] === o.key })))
    }
    radios('released', $L('Released'), getSeerrReleaseOptions())
    radios('minRating', $L('Minimum Rating'), getSeerrMinRatingOptions())
    radios('minVotes', $L('Minimum Votes'), getSeerrMinVoteOptions())
    radios('runtime', $L('Runtime'), getSeerrRuntimeOptions())
    if (my.languages.length) radios('language', $L('Original Language'), [{ key: '', label: $L('Any') }].concat(my.languages.map((l) => ({ key: l.code, label: l.name }))))
    if (hasSeerrDiscoverFilters(f) || my.status !== 'all') rows.push({ kind: 'wrap', id: 'wrap-clear', rows: [{ kind: 'clear', id: 'filter-clear', key: '', label: $L('Clear Filters') }] })
    return rows
  }
  const displayRows = () =>
    displayPanelRows({ direction: my.direction, imageType: my.imageType, imageSize: size(), banner: my.imageType === 'banner', playlistTypes: [], showText: showText() })

  const openPanel = (which, section) => {
    const current = chromeRef && chromeRef.current()
    my.opener = current ? current.id : 'sort'
    if (which === 'sort') {
      my.open = section
      loadFilterOptions()
    }
    batch(() => {
      st.panel = which
      st.panelTitle = which === 'sort' ? $L('Sort & Filter') : $L('Display')
      st.panelRows = which === 'sort' ? sortRows() : displayRows()
    })
    if (panelRef) {
      panelRef.reset()
      panelRef.select(which === 'sort' ? 'section-' + section : 'display-scroll-' + my.direction)
      focusZone()
    }
  }
  const closePanel = () => {
    st.panel = ''
    my.zone = 'chrome'
    if (chromeRef) chromeRef.select(my.opener)
    focusZone()
  }
  const pickDisplay = (r) => {
    const save = (key, value) => saveToStorage(`library_${key}_${my.layoutId}`, value)
    if (r.group === 'text') {
      my.cardText = showText() ? 'off' : 'on'
      save('cardText', my.cardText)
    } else if (r.group === 'direction') {
      my.direction = r.value
      save('gridDirection', r.value)
    } else if (r.group === 'image') {
      my.imageType = r.value
      save('imageType', r.value)
    } else if (r.group === 'size') {
      my.imageSize = r.value
      save('imageSize', r.value)
    } else return
    if (grid) grid.reset()
    batch(() => {
      layout()
      redraw()
      st.panelRows = displayRows()
    })
  }
  const onPanelSelect = (r) => {
    if (st.panel === 'display') return pickDisplay(r)
    if (r.kind === 'section') {
      my.open = my.open === r.key ? null : r.key
      st.panelRows = sortRows()
      if (panelRef) panelRef.select(r.id)
      return
    }
    if (r.id === 'filter-clear') {
      my.filters = { ...NO_FILTERS }
      my.status = 'all'
      closePanel()
      reload()
      return
    }
    const at = r.id.indexOf(':')
    const group = r.id.slice(0, at)
    const value = r.id.slice(at + 1)
    if (group === 'sort') {
      const option = getSeerrSortOptions(my.mt).find((o) => o.key === value)
      if (!option) return
      // Picking the sort in use turns it around.
      if (my.sortBy.indexOf(value + '.') === 0) my.sortBy = /\.asc$/.test(my.sortBy) ? `${value}.desc` : `${value}.asc`
      else my.sortBy = option.defaultValue
    } else if (group === 'show') {
      // The status filter only narrows what has loaded, which then reads on.
      my.status = value
      st.panelRows = sortRows()
      if (grid) grid.reset()
      redraw()
      if (shown().length < MIN_MATCHES) loadMore()
      return
    } else if (group === 'genreIds' || group === 'tvStatuses') {
      const key = parseInt(value, 10)
      const chosen = my.filters[group]
      my.filters = { ...my.filters, [group]: chosen.indexOf(key) >= 0 ? chosen.filter((k) => k !== key) : chosen.concat([key]) }
    } else my.filters = { ...my.filters, [group]: value }
    st.panelRows = sortRows()
    reload()
  }
  const onChromeSelect = (id) => {
    my.landed = true
    if (id === 'home') return goHome()
    if (id === 'search') return openKeyboard()
    if (id === 'sort') return openPanel('sort', 'sort')
    if (id === 'show') return openPanel('sort', 'show')
    if (id === 'settings') return openPanel('display')
  }

  createEffect(on(props.page.active, (a) => a && (store.navSection = 'seerr')))
  onMount(async () => {
    store.navSection = 'seerr'
    // A studio lists movies and a network series. Any other browse lists the type it was opened for.
    my.mt = props.kind === 'studio' ? 'movie' : props.kind === 'network' ? 'tv' : props.mediatype === 'tv' ? 'tv' : 'movie'
    const lib = pickStyleLibrary(store.libraries, my.mt === 'tv' ? 'tvshows' : 'movies')
    if (lib) my.layoutId = lib.Id
    const [imageSize, imageType, direction, cardText] = await Promise.all(
      ['imageSize', 'imageType', 'gridDirection', 'cardText'].map((k) => getFromStorage(`library_${k}_${my.layoutId}`)),
    ).catch(() => [])
    my.imageSize = imageSize || null
    my.imageType = imageType || 'poster'
    my.direction = direction || 'vertical'
    my.cardText = cardText || null
    await fontsReady()
    if (!my.alive) return
    layout()
    my.ready = true
    focusZone()
    const seerr = await checkSeerr()
    if (!my.alive) return
    if (!seerr.enabled) {
      batch(() => {
        st.loading = false
        st.emptyText = $L('Seerr is not configured')
      })
      return
    }
    reload()
  })

  return (
    <view
      width={1920}
      height={1080}
      forwardFocus={() => {
        focusZone()
        return true
      }}
      onUp={() => {
        if (!st.panel && !st.keyboard && my.zone === 'grid') toChrome()
        return true
      }}
      onDown={() => true}
      // Channel Up and Down switch between the header and the cards.
      onChannelUp={() => {
        if (!st.panel && !st.keyboard && my.zone === 'grid') toChrome()
        return true
      }}
      onChannelDown={() => {
        if (!st.panel && !st.keyboard && my.zone === 'chrome') toGrid()
        return true
      }}
      onLeft={() => {
        if (!st.panel && !st.keyboard && my.zone === 'grid' && style() === 'docked') toChrome()
        return true
      }}
      onRight={() => true}
      onBack={() => {
        if (st.keyboard) closeKeyboard()
        else if (st.panel) closePanel()
        else if (grid && grid.scrolled()) {
          // Back on a scrolled grid returns to its first title, as in the library.
          grid.focusIndex(0)
          toGrid()
        } else return false
        return true
      }}
    >
      <view width={1920} height={1080} colorTl={theme().background} colorTr={theme().surface} colorBl={theme().surface} colorBr={theme().surface} />
      <BackdropLayer url={st.backdrop} blur={settings.get('backdropBlurHome')} settleMs={0} />
      <view>
        <For each={boxes.keys()}>
          {(k) => {
            const b = boxes.item(k)
            return <view x={b().x} y={b().y} width={b().w} height={b().h} borderRadius={b().r || 0} color={b().color} />
          }}
        </For>
      </view>
      <view>
        <For each={texts.keys()}>
          {(k) => {
            const t = texts.item(k)
            return (
              <text
                fontFamily={t().font}
                fontSize={t().size}
                x={t().x}
                y={t().y}
                lineHeight={t().lh}
                maxWidth={t().max || 1746}
                maxLines={1}
                color={t().color}
                letterSpacing={t().spacing || 0}
                textShadow={t().shadow}
              >
                {t().text}
              </text>
            )
          }}
        </For>
      </view>
      <view>
        <Show when={st.infoY >= 0}>
          <FocusedInfo x={st.infoX} y={st.infoY} w={st.gridW} item={st.focusedItem} originalTitleMode="off" communityOnly />
        </Show>
      </view>
      <view x={st.gridX} y={st.viewTop} width={st.gridW} height={st.viewH} clipping>
        <Show when={st.cards.length}>
          <Kept gone={() => (grid = null)}>
            <Grid
              ref={(n) => (grid = n)}
              items={st.cards}
              tile={LibraryTile}
              cols={st.cols}
              tileW={st.tileW}
              tileH={st.tileH}
              viewH={st.viewH}
              viewW={st.gridW}
              opts={st.opts}
              horizontal={st.horizontal}
              slideMs={st.opts.slide}
              onGridFocus={onGridFocus}
              onGridSelect={(card) => openItem(card.raw)}
              onGridEnd={loadMore}
            />
          </Kept>
        </Show>
      </view>
      <view>
        <Show when={st.loading && !st.cards.length}>
          <Spinner x={928} y={654} size={64} />
        </Show>
      </view>
      <view>
        <Show when={st.emptyText}>
          <text fontFamily={emptyFont} fontSize={24} x={st.gridX + st.gridW / 2} y={st.viewTop + st.viewH / 2 - 14} mountX={0.5} color={theme().os(0.5)}>
            {st.emptyText}
          </text>
        </Show>
      </view>
      <Chrome
        ref={(n) => (chromeRef = n)}
        controls={st.controls}
        onChromeEdge={(dir, c) => {
          my.landed = true
          if (dir === 'down' || (dir === 'right' && c.group === 'dock')) toGrid()
          return true
        }}
        onChromeSelect={onChromeSelect}
      />
      <view>
        <Show when={st.panel}>
          <Kept gone={() => (panelRef = null)}>
            <LibraryPanel
              ref={(n) => (panelRef = n)}
              title={st.panelTitle}
              rows={st.panelRows}
              narrow={st.panel === 'display'}
              themed
              onPanelSelect={onPanelSelect}
            />
          </Kept>
        </Show>
      </view>
      <Keyboard
        ref={(n) => (kb = n)}
        overlay
        onKeyboardChange={typed}
        onKeyboardClose={closeKeyboard}
        onKeyboardNative={() => {
          st.keyboard = false
          openKeyboard()
        }}
      />
    </view>
  )
}
