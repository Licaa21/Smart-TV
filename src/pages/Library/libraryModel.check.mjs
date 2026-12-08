import assert from 'node:assert/strict'
import { stubUnloadable } from '../../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { displayPanelRows, tileArt } = await import('./libraryModel.js')

const item = { Id: 'a', ImageTags: { Primary: 'p', Thumb: 't' }, BackdropImageTags: ['b'] }
assert.match(tileArt(item, 'poster', 'http://s'), /Items\/a\/Images\/Primary/)
assert.match(tileArt(item, 'thumbnail', 'http://s'), /Images\/Thumb/)
assert.match(tileArt(item, 'banner', 'http://s', 800), /Images\/Backdrop.*maxWidth=800/)
assert.equal(tileArt({ Id: 'x' }, 'poster', 'http://s'), '')

const rows = displayPanelRows({ direction: 'vertical', imageType: 'poster', imageSize: 'medium', playlistTypes: [], showText: false })
assert.deepEqual([rows[0].group, rows[0].checked], ['text', false])
