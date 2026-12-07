// How the DOM canvas that ASS and PGS tracks draw on is moved, scaled and dimmed, and the box behind a picture
// subtitle. The canvas rests low, so it goes up out of the way of the controls by `lift`, as the text subtitles do,
// and a picture subtitle also takes the PGS settings (size, position, opacity, brightness, background), which an ASS
// track, drawn from the styling in its own file, does not.
import { cssColor } from './subtitleCanvas.js'

export const PGS_SIZE_SCALE = { small: 0.8, medium: 1, large: 1.2, xlarge: 1.4 }
// The percent of the screen the position adds to where the file puts the picture.
export const PGS_RAISE_PERCENT = { bottom: 0, lower: 10, middle: 20, higher: 30 }
// Where picture subtitles rest above the bottom of the screen when the file puts them near the edge, in percent. It is
// what the lift for the controls is measured from.
const PGS_RESTING_PERCENT = 6
export const canvasRestingPercent = (settings, isPgs) =>
  isPgs ? PGS_RESTING_PERCENT + (PGS_RAISE_PERCENT[settings.pgsSubtitlePosition] || 0) : PGS_RESTING_PERCENT

// How far the canvas has to go up so its resting bottom edge sits on the top of the controls. Zero without controls
// or when it already rests above them.
// screenHeight is the canvas's height and top its distance from the top of the screen, which differ from the screen's
// when the canvas covers a letterboxed picture.
export const canvasLift = (settings, isPgs, controlsTop, screenHeight = 1080, top = 0) => {
  if (!Number.isFinite(controlsTop)) return 0
  return Math.max(0, Math.round(top + screenHeight * (1 - canvasRestingPercent(settings, isPgs) / 100) - controlsTop))
}

// The canvas's transform, about its bottom edge: up by the lift and the PGS position, and scaled by the PGS size.
export const canvasTransform = (settings, lift, isPgs, screenHeight = 1080) => {
  const raise = isPgs ? ((PGS_RAISE_PERCENT[settings.pgsSubtitlePosition] || 0) / 100) * screenHeight : 0
  const scale = isPgs ? PGS_SIZE_SCALE[settings.pgsSubtitleSize] || 1 : 1
  return `translateY(${-Math.round(lift + raise)}px)${scale === 1 ? '' : ` scale(${scale})`}`
}

// What fades and dims the picture itself, apart from the box behind it, which has an opacity of its own.
export const pgsPictureStyle = (settings) => {
  const opacity = Number.isFinite(settings.pgsSubtitleOpacity) ? settings.pgsSubtitleOpacity : 100
  const brightness = Number.isFinite(settings.pgsSubtitleBrightness) ? settings.pgsSubtitleBrightness : 100
  return {
    opacity: opacity < 100 ? String(opacity / 100) : '',
    // Only when dimmed, since a filter over a whole screen of canvas is not free on the older sets
    filter: brightness < 100 ? `brightness(${brightness}%)` : '',
  }
}

// The box drawn behind a picture subtitle. `area` is where the picture was drawn, as fractions of the canvas, with a
// margin kept around it so the box is not tight against the letters. Nothing while its opacity is 0 or nothing is drawn.
const BOX_PAD_X = 1
const BOX_PAD_Y = 1.4
export const pgsBackgroundBox = (settings, area) => {
  const opacity = settings.pgsSubtitleBackground
  if (!area || !(opacity > 0)) return null
  const left = Math.max(0, area.left * 100 - BOX_PAD_X)
  const top = Math.max(0, area.top * 100 - BOX_PAD_Y)
  const right = Math.min(100, (area.left + area.width) * 100 + BOX_PAD_X)
  const bottom = Math.min(100, (area.top + area.height) * 100 + BOX_PAD_Y)
  return { left, top, width: right - left, height: bottom - top, background: cssColor(settings.pgsSubtitleBackgroundColor || '#000000', opacity) }
}
