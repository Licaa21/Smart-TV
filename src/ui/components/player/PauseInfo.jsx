import { createEffect, createMemo, createSignal, on } from 'solid-js'
import { autocropLogoUrl } from '../../../utils/logoAutocrop.js'
import { logoCrop } from './osdLayout.js'
import { uiFont } from '../../text.js'
import { tx } from '../../fx.js'

// What the player shows over the dimmed picture while it's paused: the title's logo (its name when it has
// none), for an episode the "S1 E2 · episode name" line, then the description. Props: info ({ logo, title,
// titleFont, line, lineFont, text, textFont } or null) and shown. The logo is cropped to its ink the way the
// controls' is, so a logo with a wide margin doesn't read small.
const GLOW = { color: '#000000ff', x: 0, y: 0, blur: 12 }
const X = 96
const TOP = 200
const LOGO_H = 130
const LOGO_MAX_W = 640
const TITLE_LH = 76.8
const LINE_LH = 40
const GAP = 18

export default function PauseInfo(props) {
  const [src, setSrc] = createSignal('')
  const [aspect, setAspect] = createSignal(0)
  const [crop, setCrop] = createSignal(null)

  createEffect(
    on(
      () => props.info && props.info.logo,
      (url, old) => {
        if (url === old) return
        setAspect(0)
        setCrop(null)
        setSrc(url || '')
        if (!url) return
        // The raw logo shows at once and is swapped for its trimmed crop when autocrop has measured it.
        autocropLogoUrl(url).then((r) => {
          if (!props.info || props.info.logo !== url || !r) return
          const c = logoCrop(r)
          if (c && r.aspectRatio) {
            setCrop(c)
            setAspect(r.aspectRatio)
          }
        })
      }
    )
  )

  const hasLogo = () => !!src() && aspect() > 0
  const logoH = () => (aspect() * LOGO_H > LOGO_MAX_W ? LOGO_MAX_W / aspect() : LOGO_H)
  const logoW = () => logoH() * aspect()
  const img = createMemo(() => {
    const c = crop()
    if (!c) return { x: 0, y: 0, w: logoW(), h: logoH() }
    const w = logoW() / c.across
    const h = logoH() / c.down
    return { x: -c.left * w, y: -c.top * h, w, h }
  })
  // The logo has to be measured before it takes the title's place, so the title shows until then.
  const headH = () => (hasLogo() ? logoH() : TITLE_LH)
  const lineY = () => TOP + headH() + GAP
  const textY = () => (props.info && props.info.line ? lineY() + LINE_LH : TOP + headH()) + GAP + 6

  return (
    <view width={1920} height={1080} transition={tx({ alpha: { duration: props.shown ? 300 : 0, easing: 'ease' } })} alpha={props.shown ? 1 : 0}>
      <view width={1920} height={1080} colorLeft="#000000d9" colorRight="#0000004d" />
      <view alpha={hasLogo() ? 1 : 0} x={X} y={TOP} width={logoW()} height={logoH()} clipping>
        <view src={src()} x={img().x} y={img().y} width={img().w} height={img().h} />
      </view>
      <view
        alpha={src() && !aspect() ? 0.001 : 0}
        width={1}
        height={1}
        src={src()}
        onEvent={{
          loaded: (_n, e) => {
            const d = e && e.dimensions
            if (!aspect() && d && d.w && d.h) setAspect(d.w / d.h)
          },
          failed: () => setSrc(''),
        }}
      />
      <text
        alpha={hasLogo() ? 0 : 1}
        fontFamily={props.info ? props.info.titleFont : uiFont()}
        fontSize={64}
        lineHeight={TITLE_LH}
        x={X}
        y={TOP}
        maxWidth={920}
        maxLines={1}
        color="#ffffffff"
        textShadow={GLOW}
      >
        {props.info ? props.info.title : ' '}
      </text>
      <text
        fontFamily={props.info ? props.info.lineFont : uiFont()}
        fontSize={32}
        lineHeight={LINE_LH}
        x={X}
        y={lineY()}
        maxWidth={920}
        maxLines={1}
        color="#ffffffe6"
        textShadow={GLOW}
      >
        {props.info && props.info.line ? props.info.line : ' '}
      </text>
      <text
        fontFamily={props.info ? props.info.textFont : uiFont()}
        fontSize={30}
        lineHeight={42}
        x={X}
        y={textY()}
        maxWidth={920}
        maxLines={8}
        color="#ffffffff"
        textShadow={GLOW}
      >
        {props.info ? props.info.text : ' '}
      </text>
    </view>
  )
}
