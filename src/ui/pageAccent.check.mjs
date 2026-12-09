// A screen keeps the accent of its own surface while another one is in front of it, and does not draw again for it.
import assert from 'node:assert/strict'
import { stubUnloadable } from '../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { createComponent, createMemo, createRoot } = await import('solid-js')
const settings = await import('../state/settings.js')
const { theme, PageSurface } = await import('./theme.js')

// No page is in front here, which reads as 'other'.
settings.update({ accentHome: '#ffffff', accentOther: '#ff0000' }, { silent: true })
let held
createRoot(() => {
  createComponent(PageSurface.Provider, {
    value: 'home',
    get children() {
      held = createMemo(() => theme().accent)
    },
  })
})
assert.equal(held(), '#ffffffff', 'a part of the Home page takes the Home accent')
assert.equal(theme().accent, '#ff0000ff', 'outside any page the one in front counts')
assert.equal(theme('home').accent, '#ffffffff')
// An accent that arrives later, as the synced one does after sign in, reaches what is already drawn.
settings.update({ accentHome: '#00ff00' }, { silent: true })
assert.equal(held(), '#00ff00ff')
console.log('pageAccent ok')
process.exit(0)
