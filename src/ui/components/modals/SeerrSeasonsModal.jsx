import $L from '../../../services/i18n.js'
import { Show, createSignal, onMount } from 'solid-js'
import EpisodeBrowser from '../player/EpisodeBrowser.jsx'
import SeerrEpisodePopup from './SeerrEpisodePopup.jsx'
import { loadSeerrSeason, seerrSeasonItems } from '../../../utils/seerrSeasons.js'
import { currentMetadataLanguage } from '../../../utils/metadataLanguage.js'

// A Seerr series' seasons as tabs with their episodes under them, drawn by the player's episode browser, and an
// episode in full in the popup over it (still, facts, description, guest stars). OK on an episode opens it, and OK on
// a guest star opens their page. Back closes the popup, then the seasons.
export default function SeerrSeasonsModal(props) {
  let browser
  let cast
  const [castOpen, setCastOpen] = createSignal(false)
  const details = () => (props.seerr && props.seerr.details) || null

  const showEpisode = (ep) => {
    setCastOpen(true)
    // The popup mounts on the next tick of the render, and takes focus once it has opened on the episode.
    setTimeout(() => {
      if (!cast || !castOpen()) return
      cast.open(ep)
      cast.setFocus()
    }, 0)
  }
  const closeGuests = () => {
    setCastOpen(false)
    cast = null
    if (browser) browser.setFocus()
  }

  onMount(async () => {
    const d = details()
    if (!d) return props.onClose()
    const named = seerrSeasonItems(d).map((x) => ({ ...x, Name: x.Name || `${$L('Season')} ${x.IndexNumber}` }))
    if (!named.length) return props.onClose()
    const language = await currentMetadataLanguage().catch(() => undefined)
    const start = named.find((x) => x.IndexNumber === props.season) || named[0]
    browser.open({ Id: `seerr-tv-${d.id}`, Type: 'Series' }, {
      key: `seerr|${d.id}|${language || ''}`,
      name: d.name || d.title || '',
      seasons: named,
      startSeasonId: start.Id,
      load: (season) => loadSeerrSeason(d, season.IndexNumber, language),
    })
  })

  return (
    <view
      onBack={() => {
        if (castOpen()) closeGuests()
        else props.onClose()
        return true
      }}
    >
      <EpisodeBrowser ref={(n) => ((browser = n), props.setRef && props.setRef(n))} onEpisode={showEpisode} />
      <Show when={castOpen()}>
        <SeerrEpisodePopup ref={(n) => (cast = n)} onPerson={(person) => person.Id && props.onPerson && props.onPerson(person)} />
      </Show>
    </view>
  )
}
