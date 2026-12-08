// The administrator's "Refresh all libraries" button beside Libraries. The scan runs on the server and
// carries on after the answer, so it is watched until it is done and Home is read again then.
import { createSignal } from 'solid-js'
import { api, getServerType, getServerUrl, getUserId } from '../../../services/jellyfinApi.js'
import { browseRefresh } from '../../../state/browseCache.js'

const SCAN_FIRST_MS = 3000
const SCAN_POLL_MS = 5000
const SCAN_POLL_MAX = 120
// How long to wait before refreshing anyway when the server will not say.
const SCAN_UNKNOWN_MS = 10000
// The arrow turns at least this long, and the tick or the warning stays this long.
export const REFRESH_BUSY_MS = 700
const RESULT_MS = 1100

// '' at rest, then 'busy', then 'started' or 'failed' for a moment.
export const [refreshNote, setRefreshNote] = createSignal('')
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const whoIsSignedIn = () => `${getServerUrl() || ''}|${getUserId() || ''}`
// A newer scan takes over from an older watch.
let latestWatch = 0
let clearNote

export const canRefreshLibraries = (user) =>
  !!(user && user.Policy && user.Policy.IsAdministrator) && (getServerType() === 'jellyfin' || getServerType() === 'emby')

const refreshHomeWhenDone = async () => {
  const watch = ++latestWatch
  const asker = whoIsSignedIn()
  const stale = () => watch !== latestWatch || asker !== whoIsSignedIn()
  for (let poll = 0; poll < SCAN_POLL_MAX; poll++) {
    await wait(poll === 0 ? SCAN_FIRST_MS : SCAN_POLL_MS)
    if (stale()) return
    const running = await api.isLibraryScanRunning()
    if (stale()) return
    if (running === null) {
      await wait(SCAN_UNKNOWN_MS)
      break
    }
    if (!running) break
  }
  if (!stale()) browseRefresh({ libraries: true, featured: true })
}

export const refreshAllLibraries = async () => {
  if (refreshNote() === 'busy') return
  clearTimeout(clearNote)
  setRefreshNote('busy')
  const [started] = await Promise.all([
    api.refreshLibraries().then(
      () => true,
      () => false,
    ),
    wait(REFRESH_BUSY_MS),
  ])
  setRefreshNote(started ? 'started' : 'failed')
  clearNote = setTimeout(() => setRefreshNote(''), RESULT_MS)
  if (started) refreshHomeWhenDone()
}

export const refreshIcon = (note) =>
  note === 'started' ? 'icons/checkRounded.webp' : note === 'failed' ? 'icons/prompt_warning.webp' : 'icons/refresh_rounded.webp'
