import * as gamesApi from '../../../services/gamesApi.js'
import { getServerUrl } from '../../../services/jellyfinApi.js'
import { getBackdropId, getBackdropTag, getImageUrl } from '../../../utils/helpers.js'
import { isSeerrTile } from '../../../utils/seerrHomeRows.js'

// The backdrop a focused title shows behind the rows.
export const backdropFor = (it) => {
  if (!it || isSeerrTile(it)) return ''
  if (it._externalBackdropUrl) return it._externalBackdropUrl
  if (it.isGame) return gamesApi.gameThumbUrl(it._library && it._library.Id, it.id, 'snap') || ''
  const target = it.Type === 'Genre' && it._representative ? it._representative : it
  const id = getBackdropId(target)
  return id ? getImageUrl(target._serverUrl || getServerUrl(), id, 'Backdrop', { maxWidth: 1280, quality: 80, tag: getBackdropTag(target) }) : ''
}
