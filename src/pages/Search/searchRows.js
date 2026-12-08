// Search's results as Home's rows, so they follow Home's style, artwork and card size.
import { shapeRow } from '../../ui/components/home/cards.js'
import { rowBox } from '../../ui/components/home/rowLayout.js'
import { aspectClassForType, isCircleType } from '../../utils/searchGroups.js'
import { discoverItem } from '../Seerr/seerrModels.js'

// The shape a Home card takes for each kind of result: stills for video, squares for music and
// playlists, a circle for people, and a poster for the rest.
export const cardTypeFor = (type) => {
  if (isCircleType(type)) return 'circle'
  const aspect = aspectClassForType(type)
  if (aspect === 'wide') return 'landscape'
  return aspect === 'square' ? 'square' : 'portrait'
}

// `kind` is 'jellyfin' for library results and 'seerr' for Seerr's. `unified` names each card's server.
// A Home row's own image type is that row's alone, so only the one set for all rows reaches here.
export const searchRow = ({ id, title, items, kind }, look, s, unified = false) => {
  const seerr = kind === 'seerr'
  const set = { ...s, homeRowImageTypes: {} }
  const shaped = shapeRow(
    {
      id: `search-${id}`,
      key: id,
      title: `${title} (${items.length})`,
      type: seerr ? 'portrait' : cardTypeFor(items[0] && items[0].Type),
      items: seerr ? items.map(discoverItem) : items,
      isSeerrRow: seerr,
      showServerBadge: unified,
    },
    look,
    set,
  )
  const box = rowBox(shaped, look, set)
  return { ...shaped, box, step: box.h, kind }
}

// The page's scroll for a focused row from `top` to `bottom`: its title 100 clear of the top, which is
// clear of a top navigation bar, and its end 40 clear of the bottom without losing the title.
export const rowScroll = (scroll, top, bottom, contentH, viewH = 1080) => {
  let next = scroll
  if (top - scroll < 100) next = top - 100
  else if (bottom - scroll > viewH - 40) next = scroll + Math.min(bottom - scroll - (viewH - 40), top - scroll - 100)
  return Math.max(0, Math.min(Math.max(0, contentH - viewH), next))
}
