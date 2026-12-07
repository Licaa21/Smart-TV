import { createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import PanelDialog from './PanelDialog.jsx'
import { layoutPlaybackInfo } from './playbackInfoLayout.js'
import { buildPlaybackInfo } from '../../../pages/Details/playbackInfoRows.js'
import { fetchDetailPlaybackInfo } from '../../../pages/Details/detailPlaybackInfo.js'
import * as settings from '../../../state/settings.js'
import { getPlatform } from '../../../platform.js'
import { getServerType } from '../../../services/jellyfinApi.js'

// How the server would play the file with the tracks the details screen has picked: a verdict, why, the settings of this
// app behind it, and the video, audio and subtitle it would use. The answer comes from a dry run of the real start, so it
// says what Play would do. OK on a setting's note closes this and opens that screen of Settings.
// Props: `api`, `item`, `tracks`, `mediaSource`, `setRef`. onClose(openSettings) is called when it closes.
export default function PlaybackInfoModal(props) {
  const [status, setStatus] = createSignal('loading')
  const [result, setResult] = createSignal(null)
  let gone = false
  onCleanup(() => (gone = true))

  const trackIndexes = () => {
    const streams = (props.mediaSource && props.mediaSource.MediaStreams) || []
    const audio = streams.filter((x) => x.Type === 'Audio')
    const subs = streams.filter((x) => x.Type === 'Subtitle')
    const tracks = props.tracks || {}
    return {
      audio: audio[tracks.audio] && audio[tracks.audio].Index,
      subtitle: tracks.subtitle >= 0 && subs[tracks.subtitle] ? subs[tracks.subtitle].Index : undefined,
    }
  }

  const load = async () => {
    const item = props.item
    const at = trackIndexes()
    setStatus('loading')
    let got = null
    try {
      got = await fetchDetailPlaybackInfo(props.api, {
        item,
        itemId: item.Id,
        serverType: item._serverType || getServerType(),
        mediaSourceId: props.mediaSource && props.mediaSource.Id,
        audioStreamIndex: at.audio,
        subtitleStreamIndex: at.subtitle,
        maxBitrate: settings.get('maxBitrate'),
      })
    } catch (e) {
      if (gone) return
      return setStatus('failed')
    }
    if (gone) return
    setResult(got)
    setStatus(got ? 'ready' : 'empty')
  }
  onMount(load)

  const info = createMemo(() => {
    const r = result()
    if (!r || status() !== 'ready') return null
    const s = settings.all()
    const at = trackIndexes()
    return buildPlaybackInfo(r, {
      audioStreamIndex: r.audioStreamIndex != null ? r.audioStreamIndex : at.audio,
      subtitleStreamIndex: at.subtitle,
      settings: { ...s },
      tizen: getPlatform() === 'tizen',
    })
  })
  const layout = createMemo(() => layoutPlaybackInfo({ status: status(), info: info() }))
  // Focus starts on Close, and again whenever what shows changes, since the stops change with it.
  const dialog = createMemo(() => ({ initial: 'close', status: status(), info: info() }))

  const pick = (id) => {
    if (id === 'retry') return load()
    props.onClose(id.indexOf('note:') === 0)
  }
  return <PanelDialog ref={props.setRef} dialog={dialog()} layout={layout} onDialogPick={pick} onDialogClose={() => props.onClose(false)} />
}
