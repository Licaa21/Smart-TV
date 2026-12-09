// Nouveau's actor header: the round photo beside the name, and everything under it back at the page's left edge.
import assert from 'node:assert/strict'
import '../../../../scripts/extensionless.mjs'
import { stubUnloadable } from '../../../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { layoutHero } = await import('./layout.js')

const d = { left: 100, top: 50, name: 'Al Pacino', meta: ['1940'], tech: [], ratings: [], isPerson: true, avatar: 'a.jpg' }
const laid = layoutHero(d, { focus: '#ffffffff' })
const photo = laid.imgs.find((i) => i.k === 'avatar')
assert.ok(photo && photo.r === photo.w / 2, 'a round photo')
assert.ok(laid.texts.every((t) => t.x >= 100 + 126), 'name and facts beside it')
assert.ok(laid.actionsY >= 50 + 126, 'the buttons under it')
// With no photo the page is as it was.
assert.equal(layoutHero({ ...d, avatar: '' }, {}).texts[0].x, 100)
console.log('personHero ok')
process.exit(0)
