import $L from '../../../services/i18n.js'
import { For, Show, createMemo, createSelector, createSignal, onCleanup } from 'solid-js'
import { softBackdrop } from '../../../services/softBackdrop.js'
import { hidesMediaDescription } from '../../../pages/Details/detailsMedia.js'
import { formatDetailReleaseDate } from '../../../utils/dateFormat.js'
import { kidsModeSettings } from '../../../utils/kidsMode.js'
import { episodeChips, episodeCode, episodeCredits, guestStarsOf } from '../../../utils/seerrEpisodeFacts.js'
import * as settings from '../../../state/settings.js'
import { fontFor, textWidth, uiFont } from '../../text.js'
import { rgba, shadowColor, theme } from '../../theme.js'
import { hex } from '../../color.js'
import { tx } from '../../fx.js'
import { lineCount } from '../player/look.js'
import { rowScroll } from '../player/modalLayouts.js'
import { EP, castContentW, castX, layoutEpisode } from './seerrEpisodeLayout.js'

const COVER = { resizeMode: { type: 'cover' } }
const SHADOW = { color: shadowColor('#000000b3'), x: 0, y: 24, blur: 80, spread: 0 }
const STILL_SHADOW = { color: shadowColor('#0000008c'), x: 0, y: 14, blur: 36, spread: 0 }
const FADE = { duration: 200, easing: 'ease' }
const GOLD = '#ffd54f'
const CHIP_ICON = { date: 'icons/calendar_month.webp', time: 'icons/scheduleRounded.webp', rating: 'icons/star.webp' }
const initialsOf = (name) => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('')

// One Seerr episode in full, over the seasons dialog: the still large and soft behind a dark wash, the number and
// series, the title, the facts as chips, the description (up and down read it), the guest stars as round photos
// (left and right move along them, OK opens one) and the people behind it. The holder mounts it, calls open(episode),
// focuses it and hears onPerson(person). Back is the holder's.
export default function SeerrEpisodePopup(props) {
  const [ep, setEp] = createSignal(null)
  const [art, setArt] = createSignal('')
  const [on, setOn] = createSignal(false)
  const [cur, setCur] = createSignal(-1)
  const [castScroll, setCastScroll] = createSignal(0)
  const [descScroll, setDescScroll] = createSignal(0)
  let timer = null
  let gen = 0
  let alive = true
  onCleanup(() => {
    alive = false
    clearTimeout(timer)
  })

  const t = () => theme()
  const head = uiFont('bold')
  const bodyFont = uiFont()
  const stars = createMemo(() => guestStarsOf(ep()).slice(0, 8).map((s, i) => ({ ...s, i, x: castX(i), nameFont: fontFor(s.name, 'bold'), roleFont: fontFor(s.character || ' ') })))
  const credits = createMemo(() =>
    episodeCredits(ep(), { director: $L('Director'), writers: $L('Writers') }).map(([label, value], i) => ({ label, value, i, valueFont: fontFor(value) })),
  )
  const description = createMemo(() => {
    const e = ep()
    if (!e) return ''
    return hidesMediaDescription({ Type: 'Episode' }, kidsModeSettings(settings.all())) ? '' : e.Overview || $L('No description available.')
  })
  const title = createMemo(() => {
    const e = ep()
    return e ? e.Name || `${$L('Episode')} ${e.IndexNumber}` : ''
  })
  // Chips with the width each needs: the picture and its gap, the text, and the padding.
  const chips = createMemo(() => {
    const e = ep()
    if (!e) return []
    const date = formatDetailReleaseDate({ PremiereDate: e.PremiereDate }, { showFullDate: true, dateFormat: settings.get('dateFormat') })
    // With no full date the helper gives a year from the item, which an episode answer does not carry.
    let x = 0
    return episodeChips(e, e.PremiereDate ? date : '').map((chip) => {
      const w = 14 + 24 + 10 + textWidth(chip.text, 21, 'bold') + 18
      const laid = { ...chip, x, w, textFont: fontFor(chip.text, 'bold') }
      x += w + 12
      return laid
    })
  })
  const laid = createMemo(() =>
    layoutEpisode({ title: title(), description: description(), chips: chips().length, stars: stars().length, credits: credits().length, lines: lineCount }),
  )
  const panelY = () => Math.round((1080 - laid().H) / 2)
  const isCur = createSelector(cur)
  const hasFocusable = () => stars().some((s) => s.id)
  const hintText = $L('Press Back to close')
  const hintFont = uiFont()
  const hintW = textWidth(hintText, 18)

  const open = (episode) => {
    const mine = ++gen
    setEp(episode)
    setDescScroll(0)
    setCastScroll(0)
    const first = guestStarsOf(episode).slice(0, 8).findIndex((s) => s.id)
    setCur(first)
    setArt('')
    const still = episode._externalPosterUrl
    // The soft copy is made once the picture is read, and until then the panel is just the wash.
    if (still) softBackdrop(still, 28, (src) => alive && mine === gen && setArt(src))
    setOn(false)
    clearTimeout(timer)
    timer = setTimeout(() => setOn(true), 16)
  }
  // Along the guest stars that have a page to open.
  const move = (step) => {
    if (!hasFocusable()) return true
    let next = cur() + step
    while (stars()[next] && !stars()[next].id) next += step
    if (stars()[next]) {
      setCur(next)
      setCastScroll(rowScroll(castScroll(), castX(next), EP.CAST_W, EP.INFO_W, castContentW(stars().length)))
    }
    return true
  }
  const scrollText = (dir) => {
    setDescScroll(Math.max(0, Math.min(laid().descMaxScroll, descScroll() + dir * EP.DESC_STEP)))
    return true
  }

  return (
    <view
      ref={(n) => {
        n.open = open
        if (props.ref) props.ref(n)
      }}
      width={1920}
      height={1080}
      transition={tx({ alpha: { duration: on() ? 200 : 0, easing: 'ease' } })}
      alpha={on() ? 1 : 0}
      onLeft={() => move(-1)}
      onRight={() => move(1)}
      onUp={() => scrollText(-1)}
      onDown={() => scrollText(1)}
      onEnter={() => {
        const star = stars()[cur()]
        if (star && star.id && props.onPerson) props.onPerson({ Id: star.id, Name: star.name })
        return true
      }}
    >
      <view width={1920} height={1080} color="#000000c7" />
      <Show when={ep()}>
        <view
          x={(1920 - EP.W) / 2}
          transition={tx({ y: { duration: on() ? 300 : 0, easing: 'ease' }, alpha: { duration: on() ? 300 : 0, easing: 'ease' } })}
          y={panelY() + (on() ? 0 : 30)}
          alpha={on() ? 1 : 0}
          width={EP.W}
          height={laid().H}
        >
          <view width={EP.W} height={laid().H} borderRadius={28} color="#00000000" shadow={SHADOW} />
          <view width={EP.W} height={laid().H} borderRadius={28} color={rgba(t().surface, 1)} />
          <view alpha={art() ? 0.8 : 0} width={EP.W} height={laid().H} borderRadius={28} src={art()} textureOptions={COVER} />
          <view width={EP.W} height={laid().H} borderRadius={28} color={rgba(t().surface, art() ? 0.6 : 0.4)} />
          <view width={EP.W} height={laid().H} borderRadius={28} color="#00000000" border={{ width: 2, color: hex(t().accentA(0.55)) }} />

          <view x={EP.PAD_X} y={EP.PAD_TOP}>
            <view alpha={episodeCode(ep()) ? 1 : 0} height={EP.HEAD_H} width={textWidth(episodeCode(ep()), 20, 'bold') + 32 + 6} borderRadius={17} color={t().accentA(0.9)}>
              <text fontFamily={head} fontSize={20} x={16} y={(EP.HEAD_H - 20 * 1.17) / 2} letterSpacing={1} color={t().onAccent}>
                {episodeCode(ep()) || ' '}
              </text>
            </view>
            <text
              fontFamily={fontFor(ep().SeriesName || ' ', 'bold')}
              fontSize={22}
              x={episodeCode(ep()) ? textWidth(episodeCode(ep()), 20, 'bold') + 32 + 6 + 16 : 0}
              y={(EP.HEAD_H - 22 * 1.17) / 2}
              maxWidth={EP.TITLE_W - 200}
              maxLines={1}
              color={t().os(0.75)}
            >
              {ep().SeriesName || ' '}
            </text>
          </view>
          <text fontFamily={fontFor(title(), 'bold')} fontSize={EP.TITLE_SIZE} lineHeight={EP.TITLE_LH} x={EP.PAD_X} y={laid().titleY} maxWidth={EP.TITLE_W} maxLines={EP.TITLE_MAX_LINES} color={t().onSurface}>
            {title() || ' '}
          </text>

          <view x={EP.PAD_X} y={laid().bodyY} width={EP.STILL_W} height={EP.STILL_H} borderRadius={18} color={t().os(0.08)} shadow={STILL_SHADOW}>
            <view alpha={ep()._externalPosterUrl ? 1 : 0} width={EP.STILL_W} height={EP.STILL_H} borderRadius={18} src={ep()._externalPosterUrl || ''} textureOptions={COVER} />
            <view width={EP.STILL_W} height={EP.STILL_H} borderRadius={18} color="#00000000" border={{ width: 2, color: hex('#ffffff2e') }} />
          </view>

          <view x={EP.INFO_X} y={laid().chipsY} width={EP.INFO_W} height={EP.CHIP_H}>
            <For each={chips()}>
              {(chip) => (
                <view x={chip.x} width={chip.w} height={EP.CHIP_H} borderRadius={22} color={chip.accent ? '#ffc10729' : t().os(0.1)} border={{ width: 2, color: hex(chip.accent ? '#ffc107a6' : t().os(0.22)) }}>
                  <view x={14} y={(EP.CHIP_H - 24) / 2} width={24} height={24} src={CHIP_ICON[chip.id]} color={chip.accent ? GOLD : t().onSurface} />
                  <text fontFamily={chip.textFont} fontSize={21} x={48} y={(EP.CHIP_H - 21 * 1.17) / 2} color={chip.accent ? GOLD : t().onSurface}>
                    {chip.text}
                  </text>
                </view>
              )}
            </For>
          </view>

          <view alpha={description() ? 1 : 0} x={EP.INFO_X} y={laid().descY} width={EP.INFO_W} height={Math.max(1, laid().descH)} clipping>
            <text
              fontFamily={fontFor(description() || ' ')}
              fontSize={EP.DESC_SIZE}
              lineHeight={EP.DESC_LH}
              y={-descScroll()}
              maxWidth={EP.INFO_W}
              contain="width"
              color={t().onSurface}
            >
              {description() || ' '}
            </text>
          </view>

          <Show when={stars().length}>
            <text
              fontFamily={head}
              fontSize={17}
              letterSpacing={1}
              x={EP.INFO_X}
              y={laid().castY + EP.CAST_HEAD_GAP}
              color={t().accent}
            >
              {$L('Guest Stars').toUpperCase()}
            </text>
            <view x={EP.INFO_X} y={laid().castY + EP.CAST_HEAD_GAP + EP.CAST_HEAD_H + EP.CAST_ROW_GAP} width={EP.INFO_W} height={EP.CAST_CARD_H + 8} clipping>
              <view x={-castScroll()} width={Math.max(EP.INFO_W, castContentW(stars().length))} height={EP.CAST_CARD_H + 8}>
                <For each={stars()}>
                  {(star) => {
                    const lit = () => isCur(star.i)
                    return (
                      <view x={star.x} y={4} width={EP.CAST_W} height={EP.CAST_CARD_H}>
                        <view width={EP.CAST_W} height={EP.CAST_CARD_H} borderRadius={16} color={t().accentA(0.25)} transition={{ alpha: FADE }} alpha={lit() ? 1 : 0} />
                        <view width={EP.CAST_W} height={EP.CAST_CARD_H} borderRadius={16} color="#00000000" border={{ width: 2, color: hex(t().focus) }} transition={{ alpha: FADE }} alpha={lit() ? 1 : 0} />
                        <view x={20} y={10} width={84} height={84} borderRadius={42} color={t().os(0.12)} />
                        <view alpha={star.photo ? 1 : 0} x={20} y={10} width={84} height={84} borderRadius={42} src={star.photo || ''} textureOptions={COVER} />
                        <text alpha={star.photo ? 0 : 1} fontFamily={star.nameFont} fontSize={28} x={62} y={35.6} mountX={0.5} color={t().os(0.75)}>
                          {initialsOf(star.name) || ' '}
                        </text>
                        <text fontFamily={star.nameFont} fontSize={17} x={6} y={102} maxWidth={EP.CAST_W - 12} maxLines={1} contain="width" textAlign="center" color={t().onSurface}>
                          {star.name}
                        </text>
                        <text alpha={star.character ? 1 : 0} fontFamily={star.roleFont} fontSize={15} x={6} y={126} maxWidth={EP.CAST_W - 12} maxLines={1} contain="width" textAlign="center" color={t().os(0.54)}>
                          {star.character || ' '}
                        </text>
                      </view>
                    )
                  }}
                </For>
              </view>
            </view>
          </Show>

          <Show when={credits().length}>
            <view x={EP.INFO_X} y={laid().creditsY + 14} width={EP.INFO_W} height={1} color={t().os(0.14)} />
            <For each={credits()}>
              {(row) => (
                <view x={EP.INFO_X} y={laid().creditsY + EP.CREDITS_PAD + row.i * (EP.CREDIT_GAP + EP.CREDIT_LH) + EP.CREDIT_GAP}>
                  <text fontFamily={head} fontSize={19} lineHeight={EP.CREDIT_LH} maxWidth={EP.CREDIT_LABEL_W - 10} maxLines={1} color={t().accent}>
                    {row.label}
                  </text>
                  <text fontFamily={row.valueFont} fontSize={19} lineHeight={EP.CREDIT_LH} x={EP.CREDIT_LABEL_W} maxWidth={EP.INFO_W - EP.CREDIT_LABEL_W} maxLines={1} color={t().os(0.8)}>
                    {row.value}
                  </text>
                </view>
              )}
            </For>
          </Show>

          <view x={EP.W - EP.PAD_X - hintW - 50} y={laid().hintY} width={38} height={EP.HINT_H} borderRadius={8} color={t().os(0.1)} border={{ width: 2, color: hex(t().os(0.4)) }}>
            <view x={9} y={4} width={20} height={20} src="icons/arrow_back.webp" color={t().onSurface} />
          </view>
          <text fontFamily={hintFont} fontSize={18} x={EP.W - EP.PAD_X - hintW} y={laid().hintY + (EP.HINT_H - 18 * 1.17) / 2} color={t().os(0.7)}>
            {hintText}
          </text>
        </view>
      </Show>
    </view>
  )
}
