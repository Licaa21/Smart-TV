// Self-check for themeMusic.js's fade: the song's output goes through a Web Audio gain node (a TV's media element
// can ignore its own volume), the element keeps its own volume when the audio context won't run, a server that
// refuses the cross-origin request gets a plain element, the fade in waits until the song is heard, and a song fades
// out before the next one takes its place:
//   node --conditions=browser src/state/themeMusic.check.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const src = join(dirname(fileURLToPath(import.meta.url)), '..')
const STUBS = {
  'services/jellyfinApi.js': `export const api = { getThemeSongs: async (id) => { globalThis.__asked.push(id); if (id === 'broken') throw new Error('down'); return id === 'none' ? { Items: [] } : { OwnerId: 'a', Items: [{ Id: 's1' }] } } }
    export const getApiKey = () => 'k'
    export const getServerType = () => 'jellyfin'
    export const getServerUrl = () => 'http://jf.test'
    export const getTokenParam = () => 'api_key'`,
  'services/connectionPool.js': `export const getApiForItem = () => null`,
  'utils/plexUrls.js': `export const withPlexToken = (u) => u`,
  'utils/seerrTarget.js': `export const isSeerrOnlyItem = () => false`,
  'state/audioPlayer.js': `export const audio = { active: false, playing: false }`,
  'state/browseCache.js': `export const watchAppVisible = () => {}`,
  'state/settings.js': `const v = { themeMusicEnabled: true, themeMusicVolume: 50, themeMusicLoop: true }
    export const get = (k) => v[k]`,
  'state/shell/shellState.js': `export const shell = { timesUp: false }`,
  'services/serverLogger.js': `export const serverLogger = { info: (c, m, x) => globalThis.__logged.push([m, x]) }`,
}
registerHooks({
  resolve(spec, ctx, next) {
    if ((spec.startsWith('.') || spec.startsWith('file:')) && !/\.(m?js|json)(\?.*)?$/.test(spec)) spec += '.js'
    return next(spec, ctx)
  },
  load(url, ctx, next) {
    const rel = url.startsWith('file:') ? fileURLToPath(url).slice(src.length + 1).replaceAll('\\', '/') : ''
    if (STUBS[rel]) return { format: 'module', shortCircuit: true, source: STUBS[rel] }
    return next(url, ctx)
  },
})

globalThis.__asked = []
globalThis.__logged = []
// How long a song takes to be heard after play(); null leaves it loading until the test says it plays.
let startMs = 10
const made = []
globalThis.document = {
  body: { appendChild() {} },
  createElement: () => {
    const listeners = {}
    const a = {
      style: {},
      volume: 1,
      attrs: {},
      removed: false,
      addEventListener: (n, f) => (listeners[n] = f),
      fire: (n) => listeners[n] && listeners[n](),
      play() {
        if (startMs !== null) setTimeout(() => this.attrs.src && this.onplaying && this.onplaying(), startMs)
        return Promise.resolve()
      },
      pause() {},
      load() {},
      remove() { this.removed = true },
      removeAttribute(n) { delete this.attrs[n]; if (n === 'crossorigin') delete this.crossOrigin },
      getAttribute(n) { return this.attrs[n] ?? null },
      set src(v) { this.attrs.src = v },
      get src() { return this.attrs.src },
    }
    made.push(a)
    return a
  },
}
let ctxState = 'running'
const gains = []
globalThis.window = {
  AudioContext: class {
    get state() { return ctxState }
    resume() {
      if (ctxState === 'running') return Promise.resolve()
      if (ctxState !== 'waking') return new Promise(() => {})
      return new Promise((r) => setTimeout(() => r((ctxState = 'running')), 200))
    }
    createGain() { const g = { gain: { value: 1 }, connect() {} }; gains.push(g); return g }
    createMediaElementSource(a) {
      if (a.sourced) throw new Error('InvalidStateError')
      a.sourced = true
      return { connect() {} }
    }
    get destination() { return {} }
  },
}

const item = { Id: 'x', Type: 'Series' }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// Until the fade has landed (a timer on Windows ticks slower than asked), at most five seconds.
const until = async (done) => {
  for (let i = 0; i < 100 && !done(); i++) await wait(50)
}
let n = 0
const fresh = async () => {
  made.length = 0
  gains.length = 0
  return import(`./themeMusic.js?run=${++n}`)
}

// 1. A running context: the fade is on the gain node and the element's own volume is left alone.
{
  const m = await fresh()
  await m.playThemeMusic('page', item)
  assert.equal(made.length, 1)
  assert.equal(gains.length, 1, 'the song goes through a gain node')
  assert.equal(made[0].crossOrigin, 'anonymous', 'Web Audio needs the cross-origin request')
  assert.ok(gains[0].gain.value < 0.2, 'it starts quiet')
  await until(() => gains[0].gain.value === 0.5)
  assert.equal(gains[0].gain.value, 0.5, 'it fades in to the Theme Music Volume')
  assert.equal(made[0].volume, 1, "the element's own volume is not used")
  m.releaseThemeMusic('page')
  await until(() => gains[0].gain.value === 0)
  assert.equal(gains[0].gain.value, 0, 'it fades out')
}

// 2. A context that won't run: the element's own volume does the fade, with no cross-origin request.
{
  ctxState = 'suspended'
  const m = await fresh()
  await m.playThemeMusic('page', item)
  assert.equal(gains.length, 0)
  assert.equal(made[0].crossOrigin, undefined)
  await until(() => made[0].volume === 0.5)
  assert.equal(made[0].volume, 0.5)
  m.releaseThemeMusic('page')
  ctxState = 'running'
}

// 3. A server that refuses the cross-origin request: the song goes again on a plain element.
{
  const m = await fresh()
  await m.playThemeMusic('page', item)
  assert.equal(made.length, 1)
  made[0].fire('error')
  await wait(50)
  assert.equal(made[0].removed, true)
  assert.equal(made.length, 2, 'a new element')
  assert.equal(made[1].crossOrigin, undefined)
  assert.ok(made[1].attrs.src, 'the song plays again')
  m.releaseThemeMusic('page')
}

// 4. A context that has stopped since: the next song is on a fresh plain element, not on a silent gain node.
{
  const m = await fresh()
  await m.playThemeMusic('page', item)
  assert.equal(gains.length, 1)
  ctxState = 'suspended'
  await m.playThemeMusic('page', { Id: 'y', Type: 'Series' })
  assert.equal(made[0].removed, true)
  assert.equal(made.length, 2)
  assert.equal(gains.length, 1)
  assert.equal(made[1].crossOrigin, undefined)
  assert.ok(made[1].attrs.src)
  ctxState = 'running'
  m.releaseThemeMusic('page')
}

// 5. Ids the server doesn't know are not asked about, and a title with no theme song is asked about once.
{
  const m = await fresh()
  globalThis.__asked.length = 0
  await m.playThemeMusic('page', { Id: 'seerr-tv-1', Type: 'Series' })
  await m.playThemeMusic('page', { Id: 'ext-tmdb_trending_movie_weekly-9', Type: 'Movie' })
  assert.deepEqual(globalThis.__asked, [])
  await m.playThemeMusic('page', { Id: 'none', Type: 'Series' })
  await m.playThemeMusic('page', { Id: 'none', Type: 'Series' })
  await m.playThemeMusic('page', { Id: 'none', Type: 'Series' })
  assert.deepEqual(globalThis.__asked, ['none'])
  m.releaseThemeMusic('page')
}

// 6. The fade starts when the song is heard, not when it is asked for: a TV takes a moment to start a stream.
{
  const m = await fresh()
  startMs = null
  globalThis.__logged.length = 0
  await m.playThemeMusic('page', item)
  await wait(500)
  assert.equal(gains[0].gain.value, 0, 'nothing fades while the song is still loading')
  await m.playThemeMusic('page', item)
  await wait(200)
  assert.equal(gains[0].gain.value, 0, 'asking again does not start the fade early')
  made[0].onplaying()
  await wait(100)
  assert.ok(gains[0].gain.value > 0 && gains[0].gain.value < 0.25, 'it starts quiet once heard')
  assert.equal(globalThis.__logged[0][0], 'Theme song')
  assert.equal(globalThis.__logged[0][1].output, 'gain')
  await until(() => gains[0].gain.value === 0.5)
  startMs = 10
  m.releaseThemeMusic('page')
}

// 7. Moving to another title fades the song out before the next one takes its place, and back again turns it around.
{
  const m = await fresh()
  await m.playThemeMusic('page', item)
  await until(() => gains[0].gain.value === 0.5)
  const first = made[0].attrs.src
  let swaps = 0
  Object.defineProperty(made[0], 'src', { set(v) { swaps++; this.attrs.src = v }, get() { return this.attrs.src } })
  const going = m.playThemeMusic('page', { Id: 'y', Type: 'Series' })
  await wait(500)
  assert.ok(gains[0].gain.value > 0 && gains[0].gain.value < 0.5, 'the first song is on its way down, not cut')
  assert.equal(made[0].attrs.src, first)
  assert.equal(swaps, 0)
  await going
  assert.equal(swaps, 1, 'then the next one loads')
  await until(() => gains[0].gain.value === 0.5)
  assert.equal(gains[0].gain.value, 0.5)
  // Away and straight back: the same song carries on.
  m.playThemeMusic('page', { Id: 'z', Type: 'Series' })
  await wait(300)
  await m.playThemeMusic('page', { Id: 'y', Type: 'Series' })
  await until(() => gains[0].gain.value === 0.5)
  assert.equal(gains[0].gain.value, 0.5)
  await wait(2500)
  assert.equal(swaps, 1, 'the swap that was called off never happens')
  // A title with no theme song: the one playing fades away.
  await m.playThemeMusic('page', { Id: 'none', Type: 'Series' })
  assert.equal(gains[0].gain.value, 0)
  assert.equal(made[0].attrs.src, undefined)
  m.releaseThemeMusic('page')
}

// 8. A lookup that fails: the song playing fades away rather than looping unheard, and the title is asked again.
{
  const m = await fresh()
  await m.playThemeMusic('page', item)
  await until(() => gains[0].gain.value === 0.5)
  globalThis.__asked.length = 0
  await m.playThemeMusic('page', { Id: 'broken', Type: 'Series' })
  await until(() => made[0].attrs.src === undefined)
  assert.equal(made[0].attrs.src, undefined)
  await m.playThemeMusic('page', { Id: 'broken', Type: 'Series' })
  assert.deepEqual(globalThis.__asked, ['broken', 'broken'])
  m.releaseThemeMusic('page')
}

// 9. Two titles asked for while the context is still waking: the element is routed once and keeps its cross-origin
// request, or the second song would be silent.
{
  ctxState = 'waking'
  const m = await fresh()
  const one = m.playThemeMusic('page', item)
  await wait(50)
  await Promise.all([one, m.playThemeMusic('page', { Id: 'y', Type: 'Series' })])
  assert.equal(made[0].crossOrigin, 'anonymous')
  assert.equal(gains.length, 1)
  await until(() => gains[0].gain.value === 0.5)
  assert.equal(gains[0].gain.value, 0.5)
  m.releaseThemeMusic('page')
}

console.log('themeMusic.check: ok')
process.exit(0)
