// What the skip prompt draws from the Skip Intro/Recap/Credits settings: its layout, where it sits and how big, and the fill,
// ink and accent it wears. Pure, so it runs without a theme. A setting left at its default changes nothing.
import { ensureVisible, isValidHexColor, toRgbTriplet } from '../../../theme/themeSpec.js'

export const SKIP_LAYOUTS = ['capsule', 'rectangle', 'sweep']

// The fill and ink each layout wears when nothing is picked. Only the rectangle is light, so it is the one with dark text.
const LIGHT_FILL = '#f4f4f6'
const DARK_FILL = '#1e1e28'
export const skipDefaultFill = (layout) => (layout === 'rectangle' ? LIGHT_FILL : DARK_FILL)
export const skipDefaultText = (layout) => (layout === 'rectangle' ? '#14161c' : '#ffffff')

export const SKIP_DEFAULTS = { layout: 'capsule', position: 'bottomRight', size: 'medium', opacity: 88 }

// The capsule shrinks or grows about the corner it is pinned to.
export const SKIP_SIZE_SCALE = { thumbnail: 0.65, small: 0.8, medium: 1, large: 1.3 }

const EDGE = 35
const TOP_EDGE = 60
// The prompt rests above the controls bar, which stays laid out while the controls are hidden (1080 - 862).
export const SKIP_BOTTOM_EDGE = 218

// 'topLeft' -> ['top', 'Left'], 'middle' -> ['middle', 'Center'].
const splitPosition = (position) => {
  if (position === 'middle') return ['middle', 'Center']
  const m = /^(top|middle|bottom)(Left|Center|Right)$/.exec(position)
  return m ? [m[1], m[2]] : ['bottom', 'Right']
}

// Where a prompt w by h (before scaling) goes on the 1920x1080 screen: its node's x and y, and the pivot the scale turns about so
// the prompt stays pinned to its corner.
export const skipPlacement = (position, size, w, h) => {
  const [v, hz] = splitPosition(position)
  const scale = SKIP_SIZE_SCALE[size] || 1
  const x = hz === 'Left' ? EDGE : hz === 'Right' ? 1920 - EDGE - w : (1920 - w) / 2
  const y = v === 'top' ? TOP_EDGE : v === 'bottom' ? 1080 - SKIP_BOTTOM_EDGE - h : (1080 - h) / 2
  return { x: Math.round(x), y: Math.round(y), scale, pivotX: hz === 'Left' ? 0 : hz === 'Right' ? 1 : 0.5, pivotY: v === 'top' ? 0 : v === 'bottom' ? 1 : 0.5 }
}

const colorOf = (value) => (isValidHexColor(value) ? value : '')

// The picks as the prompt draws them. `fill` is '' to keep the theme's panel fill, else '#rrggbb' with `fillAlpha` in 0 to 1. `text`
// and `accent` are '' to keep the theme's own, else '#rrggbb' nudged just far enough to be read on the fill.
// [panel] is the theme's own panel fill as '#rrggbb', what the text and accent are read against while no background is picked.
export const resolveSkipLook = (settings = {}, panel = '') => {
  const layout = SKIP_LAYOUTS.includes(settings.skipOverlayLayout) ? settings.skipOverlayLayout : SKIP_DEFAULTS.layout
  const opacity = Number.isFinite(settings.skipOverlayOpacity) ? settings.skipOverlayOpacity : SKIP_DEFAULTS.opacity
  const background = colorOf(settings.skipOverlayBackground)
  const fill = background || (layout === 'rectangle' ? LIGHT_FILL : '')
  const under = background || (layout === 'rectangle' ? LIGHT_FILL : panel || DARK_FILL)
  const text = colorOf(settings.skipOverlayText)
  const accent = colorOf(settings.skipOverlayAccent)
  const ownFill = !!background || opacity !== SKIP_DEFAULTS.opacity
  return {
    layout,
    position: settings.skipOverlayPosition || SKIP_DEFAULTS.position,
    size: settings.skipOverlaySize || SKIP_DEFAULTS.size,
    // The rectangle is always its light fill, at its own near-opaque alpha unless the opacity was moved.
    // With no background picked the theme's own panel takes the opacity (fill stays '').
    fill: background || layout === 'rectangle' ? '#' + toRgbTriplet(fill).split(', ').map((n) => ('0' + Number(n).toString(16)).slice(-2)).join('') : '',
    fillAlpha: ownFill ? Math.min(1, Math.max(0, opacity / 100)) : layout === 'rectangle' ? 0.96 : 0,
    text: text ? ensureVisible(text, [under]) : '',
    accent: accent ? ensureVisible(accent, [under]) : '',
  }
}
