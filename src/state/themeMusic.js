// Theme songs, played the way Core's ThemeMusicService plays them: a random theme song of the title
// (the show's for a season or episode), faded in over two seconds from when it is first heard to the Theme Music
// Volume, and looped when Loop Theme Music is on. Moving to another title fades it out before the next one
// loads. Details plays one while it's the page on top, and Home's rows do with Theme Music on Home Rows.
// Whoever started it lets go with releaseThemeMusic, which fades it out, so a page opening over another doesn't
// cut off the song the new page just started. The app going to the background stops it, and the song comes back
// when the app does.
import { api as activeApi, getApiKey, getServerType, getServerUrl, getTokenParam } from '../services/jellyfinApi.js'
import { getApiForItem } from '../services/connectionPool.js'
import { serverLogger } from '../services/serverLogger.js'
import { withPlexToken } from '../utils/plexUrls.js'
import { isSeerrOnlyItem } from '../utils/seerrTarget.js'
import { audio as music } from './audioPlayer.js'
import { watchAppVisible } from './browseCache.js'
import * as settings from './settings.js'
import { shell } from './shell/shellState.js'

const TYPES = ['Series', 'Movie', 'Season', 'Episode', 'BoxSet']
const FADE_MS = 2000
const STEP_MS = 50

// Titles the server has no theme song for, so coming back to one doesn't ask again (cleared when the app restarts).
const noSongs = new Set()
let el = null
// The song's output goes through a Web Audio gain node, since a TV's media element can ignore its own volume
// and then neither the fade nor the Theme Music Volume would do anything. A server that doesn't allow the
// request across origins (Web Audio needs that) gets the plain element from then on.
let ctx = null
let gain = null
let corsFailed = false
let gen = 0
let fadeTimer = null
// The title whose song is in the element, and whether it has made a sound yet: a TV takes a moment to start a
// stream, and a fade run before that is over by the time it is heard.
let loadedId = null
let heard = false
// The page that asked, the title the song belongs to and what it was asked with, for coming back
// from the background.
let owner = null
let sourceId = null
let asked = null

const element = () => {
  if (el) return el
  el = document.createElement('audio')
  el.style.display = 'none'
  el.addEventListener('error', onError)
  document.body.appendChild(el)
  return el
}

// A context that won't run would make the song silent. Before the first key press the engine may leave resume()
// pending, hence the wait is cut short (and tried again with the next song).
const awake = async () => {
  if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((done) => setTimeout(done, 300))])
  return ctx.state === 'running'
}

// Sets the element's output up through a gain node (once per element), or leaves it plain. Gives the element to use:
// one already routed through a context that has stopped is left and a plain one takes its place.
const route = async (a) => {
  gain = a.gainNode || null
  if (gain) {
    if (await awake()) {
      a.crossOrigin = 'anonymous'
      return a
    }
    a.remove()
    el = null
    gain = null
    return element()
  }
  if (corsFailed) return a
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return a
    if (!ctx) ctx = new Ctx()
    if (!(await awake())) return a
    // A later song can have routed the element while this one waited, and a second source for it throws.
    if (a.gainNode) {
      gain = a.gainNode
      return a
    }
    const node = ctx.createGain()
    a.crossOrigin = 'anonymous'
    ctx.createMediaElementSource(a).connect(node)
    node.connect(ctx.destination)
    a.gainNode = node
    gain = node
  } catch (e) {
    a.removeAttribute('crossorigin')
    console.warn('[themeMusic] no Web Audio', e && e.message)
  }
  return a
}

const getVol = () => (gain ? gain.gain.value : el.volume)
const setVol = (v) => {
  if (gain) gain.gain.value = v
  else el.volume = v
}

// A song that fails to load with the cross-origin request goes again on a plain element.
function onError() {
  if (!el || !el.gainNode || corsFailed) return
  // Only a song that was asked for and was refused as unsupported (what a blocked cross-origin load reports), not
  // the element being emptied or a network error.
  if (!el.getAttribute('src') || (el.error && el.error.code !== 4)) return
  corsFailed = true
  console.warn('[themeMusic] the server refused the cross-origin request, playing without the fade')
  const again = owner && asked ? { who: owner, ...asked } : null
  silence()
  el.remove()
  el = null
  gain = null
  if (again) playThemeMusic(again.who, again.item, again.server)
}

const target = () => Math.max(0, Math.min(100, Number(settings.get('themeMusicVolume')) || 0)) / 100

// From the volume it's at now, so a fade out that's turned around carries on from there.
const fadeTo = (to, then) => {
  clearInterval(fadeTimer)
  const from = getVol()
  const steps = FADE_MS / STEP_MS
  let step = 0
  fadeTimer = setInterval(() => {
    step++
    setVol(Math.max(0, Math.min(1, from + ((to - from) * step) / steps)))
    if (step < steps) return
    clearInterval(fadeTimer)
    fadeTimer = null
    if (then) then()
  }, STEP_MS)
}

// Takes the song out of the element.
const unload = () => {
  clearInterval(fadeTimer)
  fadeTimer = null
  loadedId = null
  heard = false
  if (!el) return
  el.onplaying = null
  el.pause()
  el.removeAttribute('src')
  el.load()
}

const silence = () => {
  gen++
  sourceId = null
  unload()
}

// The song's stream: Silo hands out a link per play, Plex plays the theme's own path, and Jellyfin
// and Emby stream it as mp3.
const songUrl = async (api, via, ownerId, songId) => {
  if (api.getThemeSongUrl) return api.getThemeSongUrl(ownerId, songId)
  const base = (via && via._serverUrl) || getServerUrl()
  const token = (via && via._serverAccessToken) || getApiKey()
  const type = (via && via._serverType) || getServerType()
  if (type === 'plex') return withPlexToken(base.replace(/\/+$/, '') + songId, token)
  return `${base}/Audio/${encodeURIComponent(songId)}/stream?static=true&audioCodec=mp3&audioBitrate=128000&${getTokenParam(type)}=${encodeURIComponent(token)}`
}

// `server` is the other server's record when the title is from one (Details' props.server).
export const playThemeMusic = async (who, item, server) => {
  owner = who
  asked = { item, server }
  if (!settings.get('themeMusicEnabled') || (music.active && music.playing) || shell.timesUp) return
  // There's no theme song for a title the server has never heard of.
  if (!item || isSeerrOnlyItem(item) || TYPES.indexOf(item.Type) < 0) return releaseThemeMusic(who)
  const id = (item.Type === 'Episode' || item.Type === 'Season') && item.SeriesId ? item.SeriesId : item.Id
  // The ids of Seerr's titles and the plugin's own rows (seerr-tv-1, ext-tmdb_...) aren't on the server, which answers 400.
  if (/^(seerr-|ext-)/.test(String(id))) return releaseThemeMusic(who)
  if (id === loadedId) {
    // The title whose song is in the element: a swap to another is called off and a fade out turns around.
    if (sourceId !== id) {
      gen++
      sourceId = id
    }
    if (heard) fadeTo(target())
    return
  }
  if (id === sourceId) return // on its way already
  const my = ++gen
  sourceId = id
  // The song before fades out while this one is looked up.
  const faded = new Promise((done) => (heard && !el.ended ? fadeTo(0, done) : done()))
  try {
    let url = null
    let songs = []
    const api = getApiForItem(server || item) || activeApi
    let res = null
    if (!noSongs.has(id)) {
      res = await api.getThemeSongs(id)
      songs = (res && res.Items) || []
      if (!songs.length) {
        noSongs.add(id)
        if (noSongs.size > 300) noSongs.delete(noSongs.values().next().value)
      }
    }
    if (songs.length) {
      const song = songs[Math.floor(Math.random() * songs.length)]
      url = await songUrl(api, server || item, (res && res.OwnerId) || id, song.Id)
    }
    await faded
    if (my !== gen) return
    unload()
    if (!url) return
    const a = await route(element())
    if (my !== gen) return
    a.loop = settings.get('themeMusicLoop') !== false
    setVol(0)
    const since = Date.now()
    a.onplaying = () => {
      a.onplaying = null
      if (loadedId !== id) return
      heard = true
      // The report's line for a TV: which output the song went to and how long it took to be heard.
      serverLogger.info('Playback', 'Theme song', { output: gain ? 'gain' : 'plain', context: ctx ? ctx.state : 'none', startedMs: Date.now() - since })
      // Not when another title has been asked for meanwhile: this one is about to give way.
      if (owner && sourceId === id) fadeTo(target())
    }
    loadedId = id
    a.src = url
    const started = a.play()
    if (started && started.catch) started.catch(() => {})
  } catch (e) {
    // The song before is not left looping unheard, and this title is asked about again next time.
    faded.then(() => my === gen && silence())
    console.warn('[themeMusic] no theme song for', id, e && e.message)
  }
}

// Fades out what `who` started. A song another page started since keeps playing.
export const releaseThemeMusic = (who) => {
  if (owner !== who) return
  owner = null
  asked = null
  // A song still being looked up is dropped.
  if (sourceId !== loadedId) {
    gen++
    sourceId = loadedId
  }
  if (!heard) return silence()
  const my = gen
  fadeTo(0, () => my === gen && silence())
}

// Time's up stops whichever page's song is playing, and none starts again while it shows.
export const stopThemeMusic = () => releaseThemeMusic(owner)

watchAppVisible((hidden) => {
  if (hidden) return silence()
  if (owner && asked) playThemeMusic(owner, asked.item, asked.server)
})
