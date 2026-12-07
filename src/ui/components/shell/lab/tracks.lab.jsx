import { onCleanup, onMount } from 'solid-js'
import TrackModal from '../../player/TrackModal.jsx'
import Keyboard from '../../Keyboard.jsx'
import { getStore } from '../../../../state/store.js'

// /lab/tracks: the player's track list with a long list of subtitle tracks (the chip and search strip).
// Data: count (tracks, default 20).
export default function TracksLab(props) {
  let modal
  let kb
  let set = () => {}
  const store = getStore()
  store.navVisible = false
  onCleanup(() => (store.navVisible = true))
  const langs = [['eng', 'English'], ['ron', 'Romanian'], ['fre', 'French'], ['ger', 'German'], ['', 'Track']]
  const tracks = Array.from({ length: props.count || 20 }, (_, i) => {
    const [language, name] = langs[i % langs.length]
    return { id: i, label: `${i + 1} - ${name} SRT`, detail: language || 'Unknown', selected: i === 1, track: { language, text: `${i + 1} ${name} ${language}` } }
  })
  onMount(() => {
    setTimeout(() => {
      window.__tracksLab = { modal }
      modal.open({
        title: 'Subtitle Track',
        rows: [{ id: -1, label: 'None' }, ...tracks, { divider: true }, { id: 'offset', label: 'Offset' }, { id: 'appearance', label: 'Appearance' }, { divider: true }, { id: 'cancel', label: 'Cancel', dimmed: true }],
      })
      modal.setFocus()
    }, 60)
  })
  return (
    <view width={1920} height={1080} color="#000000ff">
      <TrackModal
        ref={(n) => (modal = n)}
        onTrackRow={(id) => (window.__tracksLab.picked = id)}
        onTrackSearch={(value, setter) => {
          set = setter
          kb.open({ value })
          kb.setFocus()
        }}
      />
      <Keyboard ref={(n) => (kb = n)} overlay onKeyboardChange={(text) => set(text)} onKeyboardClose={() => modal.setFocus()} />
    </view>
  )
}
