import $L from '../../../services/i18n.js'
import { createMemo, createSignal, Show } from 'solid-js'
import CountdownRing from './CountdownRing.jsx'
import { uiFont } from '../../text.js'
import { hex } from '../../color.js'
import { theme, rgba } from '../../theme.js'
import { previewPalette } from '../previews/palette.js'
import * as settings from '../../../state/settings.js'
import { textWidth } from './look.js'
import { formatRemaining, panelFill, panelShadow } from './overlayLook.js'
import { resolveSkipLook, skipPlacement } from './skipLook.js'

const SEGMENT_LABELS = { intro: 'Intro', outro: 'Outro', preview: 'Preview', recap: 'Recap', commercial: 'Commercial' }
const RING = 52
const NO_PROMPT = { type: 'intro', start: 0, remainingSeconds: 0, progress: 0 }

// The skip prompt: by default a capsule with the skip glyph, "Skip Intro", "Ends in 1:29" and a ring that
// drains for as long as the segment has left, as the Media Segment Countdown setting picks. Under
// a minute, with both countdowns on, the ring holds the seconds instead of the timer text. The Skip
// Intro/Recap/Credits settings (skipLook.js) pick the layout (the capsule, a light rectangle with a bar
// along its foot, or a sweep that drains across the button), the corner it sits in, its size and its
// colors; `s` hands over the settings to draw, which the settings preview uses for the ones being tried.
// `prompt` is popups.js' { type, start, remainingSeconds, progress }, `show` draws it. At the default
// corner it sits right 35, bottom clear of the controls bar (its 212 plus 6), which stays laid out
// while the controls are hidden. Enter calls skipSegment() on its holder, and the other keys go on to it.
export default function SkipPrompt(props) {
  const [active, setActive] = createSignal(false)
  const font = uiFont('bold')
  const t = () => theme('skip')
  const all = () => props.s || settings.all()
  const shadow = panelShadow()
  const look = createMemo(() => {
    const p = props.prompt || NO_PROMPT
    const th = t()
    const sk = resolveSkipLook(all(), th.surface.slice(0, 7))
    const layout = sk.layout
    // The settings preview hands over the countdown style being tried.
    const style = p.countdownStyle || all().nextUpCountdownStyle || 'both'
    const bar = style === 'progressBar' || style === 'both'
    const timer = style === 'timer' || style === 'both'
    const secs = Math.max(0, p.remainingSeconds)
    // Only the capsule has a ring to hold the number, so anywhere else the timer stays as text.
    const capsule = layout === 'capsule'
    const inRing = capsule && timer && bar && secs < 60
    // Cinema Mode's trailers say just Skip.
    const label = p.label || $L('Skip {segment}').replace('{segment}', $L(SEGMENT_LABELS[p.type] || SEGMENT_LABELS.intro))
    const timerText = timer && !inRing ? $L('Ends in {time}').replace('{time}', formatRemaining(secs)) : ''
    const labelW = textWidth(label, 22, 'bold')
    const timerW = timerText ? textWidth(timerText, 20, 'bold') : 0
    const light = layout === 'rectangle'
    const text = sk.text || (light ? '#14161c' : '')
    // The settings preview wears the accent being tried, which the saved theme doesn't know yet.
    const accent = sk.accent || (props.s ? previewPalette(props.s, 'skip').accent : th.accent)
    const fill = sk.fill ? rgba(sk.fill, sk.fillAlpha) : sk.fillAlpha ? rgba(th.surface, sk.fillAlpha) : panelFill(th)
    let w, h, labelX, ringX = 0, glyphX = 30, glyphSize = 29
    if (capsule) {
      // 1 border, 29 padding, the 29 glyph and 13 to the label.
      labelX = 72
      ringX = (timerText ? labelX + labelW + 12 + timerW : labelX + labelW) + 19
      w = Math.round((bar ? ringX + RING : ringX - 19) + 24)
      h = (bar ? RING : 29) + 32
    } else if (light) {
      glyphX = 26
      glyphSize = 26
      labelX = 65
      w = Math.round(labelX + labelW + (timerText ? 12 + timerW : 0) + 30)
      h = 70
    } else {
      // The label and timer sit in the middle of a button at least 280 wide.
      const inner = labelW + (timerText ? 14 + timerW : 0)
      w = Math.max(280, Math.round(inner + 76))
      h = 66
      labelX = Math.round((w - inner) / 2)
    }
    const place = skipPlacement(sk.position, sk.size, w, h)
    return {
      layout,
      w,
      h,
      ...place,
      r: layout === 'capsule' ? Math.min(41, h / 2) : 10,
      fill,
      accent,
      ink: text || th.onSurface,
      soft: text ? rgba(text, light ? 0.6 : 0.5) : light ? rgba('#14161c', 0.6) : th.os(0.5),
      track: text ? rgba(text, 0.16) : th.os(0.16),
      barTrack: rgba('#14161c', 0.18),
      sweep: rgba(accent, 0.38),
      label,
      labelX,
      labelY: h / 2 - 11 - (light ? 2 : 0),
      timerText,
      timerX: layout === 'sweep' ? labelX + labelW + 14 : labelX + labelW + 12,
      ringX,
      glyphX,
      glyphSize,
      number: inRing ? String(secs) : '',
      ring: capsule && bar ? 1 : 0,
      barOn: bar && layout !== 'capsule',
      glyph: capsule && bar && !inRing ? 1 : 0,
      showGlyph: layout !== 'sweep' ? 1 : 0,
      progress: bar ? p.progress : 0,
    }
  })
  const radius = () => (t().isPixel ? 0 : look().r)
  return (
    <view
      ref={(n) => props.ref && props.ref(n)}
      x={look().x}
      y={look().y}
      width={look().w}
      height={look().h}
      scale={look().scale}
      pivotX={look().pivotX}
      pivotY={look().pivotY}
      alpha={props.show ? 1 : 0}
      // A click with the Magic Remote's cursor skips (app/pointer.js).
      onPointerClick={() => props.show && props.skipSegment && props.skipSegment()}
      onFocusChanged={setActive}
      onEnter={() => {
        if (props.skipSegment) props.skipSegment()
        return true
      }}
    >
      <view width={look().w} height={look().h} borderRadius={radius()} color="#00000000" shadow={shadow} />
      <view width={look().w} height={look().h} borderRadius={radius()} color={look().fill} />
      <view width={look().w} height={look().h} borderRadius={radius()} color="#00000000" border={{ width: 1, color: hex(t().focus) }} alpha={active() ? 1 : 0} />
      <Show when={look().layout === 'sweep' && look().barOn}>
        <view width={Math.round(look().w * Math.min(1, Math.max(0, look().progress)))} height={look().h} borderRadius={radius()} color={look().sweep} />
      </Show>
      <view x={look().glyphX} y={(look().h - look().glyphSize) / 2 - (look().layout === 'rectangle' ? 2 : 0)} width={look().glyphSize} height={look().glyphSize} src="icons/skip_next.webp" color={look().accent} alpha={look().showGlyph} />
      <text fontFamily={font} fontSize={22} x={look().labelX} y={look().labelY} lineHeight={26} color={look().ink}>
        {look().label}
      </text>
      <text
        alpha={look().timerText ? 1 : 0}
        fontFamily={font}
        fontSize={20}
        x={look().timerX}
        y={look().labelY + 1.5}
        lineHeight={23}
        color={look().soft}
      >
        {look().timerText || ' '}
      </text>
      <view x={look().ringX} y={16} width={52} height={52} alpha={look().ring}>
        <CountdownRing size={52} stroke={4} progress={look().progress} track={look().track} value={look().accent} />
        <view x={15} y={15} width={22} height={22} src="icons/skip_next.webp" color={look().accent} alpha={look().glyph} />
      </view>
      <text
        alpha={look().number ? 1 : 0}
        fontFamily={font}
        fontSize={20}
        x={look().ringX + 26}
        y={32.5}
        lineHeight={23}
        mountX={0.5}
        color={look().ink}
      >
        {look().number || ' '}
      </text>
      <Show when={look().layout === 'rectangle' && look().barOn}>
        <view y={look().h - 6} width={look().w} height={6} color={look().barTrack} />
        <view y={look().h - 6} width={Math.round(look().w * Math.min(1, Math.max(0, look().progress)))} height={6} color={look().accent} />
      </Show>
    </view>
  )
}
