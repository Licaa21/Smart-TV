// The parts of the app that can each take an accent color of their own. `key` is the setting that holds the pick, and an
// empty value means the surface keeps whatever the active theme says, which is how every surface starts out. The names are
// the ones the Moonbase plugin's User defaults hold, so a default set there reaches the app.
import { isValidHexColor } from './themeSpec.js'

export const ACCENT_SURFACES = [
  { id: 'navigation', key: 'accentNavigation' },
  { id: 'home', key: 'accentHome' },
  { id: 'settings', key: 'accentSettings' },
  // The fill of a focused row or button in Settings, which a theme takes from its button color and not its accent.
  { id: 'settingsFocus', key: 'accentSettingsFocus', swatchFrom: 'buttonFocused' },
  { id: 'achievements', key: 'accentAchievements' },
  { id: 'details', key: 'accentDetails' },
  { id: 'player', key: 'accentPlayer' },
  { id: 'skip', key: 'accentSkip' },
  { id: 'liveTv', key: 'accentLiveTv' },
  { id: 'other', key: 'accentOther' },
]

export const ACCENT_KEYS = ACCENT_SURFACES.map((s) => s.key)

// What Apply to All Surfaces writes: every surface's accent, and the outline around whatever is selected, which is a color
// of its own that the picker treats like the rest.
export const ACCENT_ALL_KEYS = [...ACCENT_KEYS, 'focusBorderColor']

// A surface that lives inside another wears that one's accent while it has none of its own. Achievements are a screen of
// Settings, so a pick for Settings reaches them too until they are given their own.
const ACCENT_INHERITS = { achievements: 'settings' }

const KEY_OF = ACCENT_SURFACES.reduce((map, s) => ({ ...map, [s.id]: s.key }), {})

// The color a person picked for a surface, or '' when they never did.
export const pickedAccent = (s, id) => (isValidHexColor(s && s[KEY_OF[id]]) ? s[KEY_OF[id]] : '')

export const effectiveAccent = (s, id) => pickedAccent(s, id) || (ACCENT_INHERITS[id] ? pickedAccent(s, ACCENT_INHERITS[id]) : '')

export const anyAccentPicked = (s) => ACCENT_KEYS.some((key) => isValidHexColor(s && s[key]))

// The surface a page belongs to, from its route pattern. Search, the libraries, Seerr, the calendar and the rest are 'other'.
export const surfaceOfPattern = (pattern) => {
  const p = String(pattern || '')
  if (p === '/home') return 'home'
  if (p === '/settings') return 'settings'
  if (p.indexOf('/player/') === 0 || p === '/nowplaying') return 'player'
  if (p === '/livetv' || p === '/recordings') return 'liveTv'
  if (/^\/(details|person|album|artist)\//.test(p) || p.indexOf('/seerr/item/') === 0) return 'details'
  return 'other'
}
