import { For, Show, createEffect, createMemo, createSignal, on, onCleanup } from 'solid-js'
import { labelSets, watchMarks } from '../home/cardMarks.js'
import { animeOf, labelsIdOf } from '../home/cards.js'
import * as settings from '../../../state/settings.js'
import { getServerUrl } from '../../../services/jellyfinApi.js'
import { textReady } from '../../text.js'
import LabelSet from '../home/LabelSet.jsx'
import IncompleteBadge from '../home/IncompleteBadge.jsx'

// The admin's poster labels over an item's art, such as a details page's episode still or a library
// tile: the labels for `item` in a box `w` by `h`, each corner's stack starting at `top`, `topRight`,
// `bottom` and `bottomLeft`, at `scale` with `inset` from the sides. It watches its own item and
// redraws only when its labels do. `anime` adds the item's anime marker pill, for a still that draws
// none of its own. `recordings` adds the Incomplete badge of a partly recorded title.
// `beside` ({ w, h }) is a badge in the top left corner whose line they share.
export default function StillLabels(props) {
  const [marks, setMarks] = createSignal(0)
  const bump = () => setMarks(marks() + 1)
  let watch = null
  let watchedId = null
  let watchedMark = null
  let watchedOwn = null
  const follow = () => {
    const it = props.item
    // An item with no server of its own is the signed-in server's.
    const server = it && (it._serverUrl || props.server || getServerUrl())
    const id = it ? labelsIdOf(it, settings.all(), server) : ''
    const anime = it && props.anime ? animeOf(it, settings.all(), server) : null
    const mark = anime ? anime.id : ''
    // An Incomplete badge is the item's own, so a reused tile watches again for its new title.
    const own = props.recordings && it ? it.Id : ''
    if (watch && watchedId === id && watchedMark === mark && watchedOwn === own) return
    if (watch) watch.stop()
    watchedId = id
    watchedMark = mark
    watchedOwn = own
    watch = id || anime || (it && props.recordings) ? watchMarks({ raw: it, labelsId: id, anime }, bump) : null
    bump()
  }
  createEffect(on(() => props.item, follow))
  // The labels size their pills by measuring, so they lay out again once the faces are in.
  textReady().then(bump)
  onCleanup(() => watch && watch.stop())

  const incomplete = () => {
    marks()
    return !!(props.recordings && watch && watch.read().incomplete)
  }
  const sets = createMemo(() => {
    marks()
    const seen = watch ? watch.read() : null
    if (!seen || !(seen.badges.length || seen.anime)) return []
    const at = (v, d) => (v == null || v === '' ? d : Number(v))
    const card = {
      labelsId: watchedId,
      labelsTop: at(props.top, 8),
      labelsTopRight: at(props.topRight, 8),
      labelsBottom: at(props.bottom, 8),
      labelsBottomLeft: at(props.bottomLeft, at(props.bottom, 8)),
    }
    return labelSets(seen.badges, card, Number(props.w), Number(props.h), incomplete(), bump, { scale: at(props.scale, 0.8), inset: at(props.inset, 8), anime: seen.anime, beside: props.beside })
  })
  return (
    <view x={props.x || 0} y={props.y || 0}>
      <For each={sets()}>{(ls) => <LabelSet w={props.w} h={props.h} nodes={ls.nodes} />}</For>
      <Show when={incomplete()}>
        <IncompleteBadge x={8} y={Number(props.top || 8)} />
      </Show>
    </view>
  )
}
