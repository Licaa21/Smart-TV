import $L from '../../../services/i18n.js'
import { onCleanup, onMount } from 'solid-js'
import PlaybackInfo from '../player/PlaybackInfo.jsx'
import { buildPlaybackInfo } from '../../../utils/playbackInfo.js'
import { buildForkNotes } from '../../../utils/playbackInfoNotes.js'
import { fetchDetailPlaybackInfo } from '../../../pages/Details/detailPlaybackInfo.js'
import * as settings from '../../../state/settings.js'
import { getPlatform } from '../../../platform.js'
import { getServerType } from '../../../services/jellyfinApi.js'

// How the server would play the file with the tracks the details screen has picked, drawn with the player's Playback
// Information panel. The answer comes from a dry run of the real start, so it says what Play would do. When one of this
// app's own settings is behind a line of it, the button under the list opens that screen of Settings.
export default function PlaybackInfoModal(props) {
  let box
  let gone = false
  onCleanup(() => (gone = true))

  const methodOf = (r) => (r.supportsDirectPlay ? 'DirectPlay' : r.supportsDirectStream ? 'DirectStream' : 'Transcode')
  const load = async () => {
    const item = props.item
    const streams = (props.mediaSource && props.mediaSource.MediaStreams) || []
    const audio = streams.filter((x) => x.Type === 'Audio')
    const subs = streams.filter((x) => x.Type === 'Subtitle')
    const tracks = props.tracks || {}
    const activeAudio = audio[tracks.audio] && audio[tracks.audio].Index
    const activeSub = tracks.subtitle >= 0 && subs[tracks.subtitle] ? subs[tracks.subtitle].Index : undefined
    let result = null
    try {
      result = await fetchDetailPlaybackInfo(props.api, {
        item,
        itemId: item.Id,
        serverType: item._serverType || getServerType(),
        mediaSourceId: props.mediaSource && props.mediaSource.Id,
        audioStreamIndex: activeAudio,
        subtitleStreamIndex: activeSub,
        maxBitrate: settings.get('maxBitrate'),
      })
    } catch (e) {
      result = null
    }
    if (gone || !box) return
    if (!result) {
      box.setSections([{ id: 'playback', title: $L('Playback'), rows: [{ note: $L('The server did not answer.') }] }])
      return
    }
    const s = settings.all()
    const method = methodOf(result)
    const sections = buildPlaybackInfo({
      session: { mediaSource: result.source, capabilities: {} },
      playMethod: method,
      selectedAudioIndex: result.audioStreamIndex != null ? result.audioStreamIndex : activeAudio,
      selectedSubtitleIndex: activeSub != null ? activeSub : -1,
      maxBitrate: result.maxStreamingBitrate || s.maxBitrate,
      transcodeForced: !!s.preferTranscode,
      isLiveTV: false,
      item,
      isTizen: getPlatform() === 'tizen',
      settings: { allowManyStreams: s.allowManyStreams, forceCompatibleAv1Transcode: s.forceCompatibleAv1Transcode, dolbyVisionAsHdr10: s.dolbyVisionAsHdr10, allowHevcLevel52: s.allowHevcLevel52 },
    })
    box.setSections(sections)
    const notes = buildForkNotes({
      method: method === 'DirectPlay' ? 'direct' : 'server',
      source: result.source,
      reasonKeys: (result.transcodeReasons || []).map((x) => String(x).toLowerCase()),
      settings: { allowManyStreams: s.allowManyStreams, forceCompatibleAv1Transcode: s.forceCompatibleAv1Transcode, dolbyVisionAsHdr10: s.dolbyVisionAsHdr10, allowHevcLevel52: s.allowHevcLevel52 },
      tizen: getPlatform() === 'tizen',
    })
    // The button is there once the answer says a setting is involved.
    if (notes.length) box.open(sections, $L('Open Playback Settings'))
  }

  onMount(() => {
    box.open([{ id: 'playback', title: $L('Playback'), rows: [{ note: $L('Loading...') }] }], '')
    load()
  })

  return (
    <view
      onBack={() => {
        props.onClose(false)
        return true
      }}
    >
      <PlaybackInfo ref={(n) => ((box = n), props.setRef && props.setRef(n))} closePanel={() => props.onClose(false)} onAction={() => props.onClose(true)} />
    </view>
  )
}
