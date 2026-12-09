import { For, Index, Show, createMemo, createSelector, createSignal, onCleanup } from 'solid-js'
import { fontFor, fontProps, uiFont } from '../../text.js'
import { rgba, shadowColor, theme } from '../../theme.js'
import { hex } from '../../color.js'
import { textWidth, white } from './look.js'
import { TRACK, trackLayout, centerIfNeeded } from './layouts.js'
import { keyed } from '../library/pageKit.js'
import { tx } from '../../fx.js'
import $L from '../../../services/i18n.js'
import { OTHER_LANGUAGE, filterTracks, needsTrackFilter, trackLanguages } from '../../../utils/trackFilter.js'

// One of the player's track pickers (the subtitle slot, the second track, the sleep timer). Rows are
// { id, label, detail, selected, dimmed, disabled, left, right } or { divider: true }, footers are lines of
// text under the list. The holder mounts it, calls open({ title, rows, footers, details, still }),
// focuses it, and hears onTrackRow(id). Back is left to the holder. setFooters(footers) changes the
// lines under the list while it stays put, and refresh({ rows, details, footers }) any of them, focus
// staying on the same row. A dimmed row such as Cancel still draws in the theme's
// name color; a disabled one is faded, and the holder ignores it.
// A long list of tracks (rows with a `track` of { language, text }) gets a strip over it: the languages in it as
// chips and then a search button with the actions that sat at the bottom of the list (the rows after the last
// track, such as Offset, Appearance and Cancel), so none of them is a scroll away. Channel Up goes to the strip
// from anywhere and Channel Down back to the chosen track. onTrackSearch(query, set) opens the keyboard and
// calls set(text) as the field changes.
// shortcut: a name wider than the dialog is cut off and doesn't scroll while focused. Add a marquee
// if testers miss the long names.
const SHADOW = { color: shadowColor('#000000cc'), x: 0, y: 15, blur: 50, spread: 0 }

// A note is set in italics, slanted from Roboto Regular. The canvas cuts a slanted last letter at
// the text's advance width, so a no-break space gives it room. Canvas faces sit a pixel lower than
// the SDF ones.
const STRIP_H = 64
const PILL_H = 44
const PILL_GAP = 10
const STRIP_W = 588
const pillWidth = (label) => Math.ceil(textWidth(label, 22, 'bold')) + 36
const place = (items) => {
  let x = 0
  return items.map((it) => {
    const w = pillWidth(it.label)
    const placed = { ...it, x, w }
    x += w + PILL_GAP
    return placed
  })
}
const italic = (f) => (/^roboto/.test(f) ? 'roboto-web@italic' : f)

export default function TrackModal(props) {
  const [title, setTitle] = createSignal('')
  const [rows, setRows] = createSignal([])
  const [footers, setFootersSig] = createSignal([])
  const [details, setDetails] = createSignal([])
  const [cur, setCur] = createSignal(0)
  const [language, setLanguage] = createSignal('')
  const [query, setQuery] = createSignal('')
  // Where the cursor is along each strip row.
  const [pos, setPos] = createSignal({ chips: 0, actions: 0 })
  const [scroll, setScroll] = createSignal(0)
  const [on, setOn] = createSignal(false)
  const [active, setActive] = createSignal(false)
  const [titleFont, setTitleFont] = createSignal(uiFont('bold'))
  const footFont = uiFont()
  let timer = null
  onCleanup(() => clearTimeout(timer))

  const tracks = createMemo(() => (rows() || []).filter((r) => r.track))
  const filtered = createMemo(() => needsTrackFilter(tracks().length))
  // The rows as drawn: the whole list, or for a long one the strip, the rows ahead of the tracks (None) and the
  // tracks that pass the language and the search.
  const shown = createMemo(() => {
    const list = rows() || []
    if (!filtered()) return list
    const first = list.findIndex((r) => r.track)
    const last = list.map((r) => !!r.track).lastIndexOf(true)
    const kept = filterTracks(
      tracks().map((r) => r.track),
      { language: language(), query: query() },
    ).map((i) => tracks()[i])
    const chips = [{ id: '', label: $L('All'), code: '', on: !language() }].concat(
      trackLanguages(tracks().map((r) => r.track)).map(({ code, count }) => {
        const value = code || OTHER_LANGUAGE
        return { id: value, code: value, label: `${code ? code.toUpperCase() : $L('Other')} ${count}`, on: language() === value }
      }),
    )
    const actions = [{ id: '#search', search: true, label: query() || $L('Search tracks'), on: !!query() }].concat(
      list
        .slice(last + 1)
        .filter((r) => !r.divider)
        .map((r) => ({ id: r.id, label: r.label, dimmed: r.dimmed })),
    )
    return [
      { id: '#chips', strip: 'chips', h: STRIP_H, items: place(chips) },
      { id: '#actions', strip: 'actions', h: STRIP_H, items: place(actions) },
      ...list.slice(0, first),
      ...kept,
    ]
  })
  const placed = createMemo(() => trackLayout(title() || '', shown(), footers() || [], details() || []))
  const viewH = () => Math.min(placed().contentH, TRACK.MAX) + 2 * TRACK.PAD
  const boxH = () => viewH() + 2
  const boxY = () => Math.round((1080 - boxH()) / 2)
  // The theme colors the row focus fill, the chosen indicator, the names and the dividers.
  const t = createMemo(() => theme())
  const view = createMemo(() => {
    const th = t()
    return placed().rows.map((r) => ({
      ...r,
      icon: r.selected ? 'icons/track_selected.webp' : 'icons/track_unselected.webp',
      iconColor: r.selected ? th.accent : white(0.55),
      labelFont: fontFor(r.label || '', 'bold'),
      detailFont: fontFor(r.detail || ''),
    }))
  })
  // The sleep timer's footer ticks every second, which lays the rows out again, so rows stay by key.
  const rowList = keyed(view, (r) => r.key)
  const isCur = createSelector(() => (active() ? cur() : -1))

  const reveal = () => {
    const r = placed().rows[cur()]
    if (!r) return
    setScroll(centerIfNeeded(scroll(), TRACK.PAD + r.y, r.h, viewH(), placed().contentH + 2 * TRACK.PAD))
  }
  // Focus starts on the chosen row (or one marked start), else the first, and the modal fades and
  // slides in unless it's `still`, the same dialog changing its content. Details are lines of
  // { text, note } under the title.
  const styleDetails = (lines) =>
    (lines || []).map((d) => {
      const font = d.note ? italic(fontFor(d.text)) : fontFor(d.text)
      return { ...d, text: d.note ? `${d.text} ` : d.text, font, ty: /-web|@/.test(font) ? 32 : 31, color: white(d.note ? 0.55 : 0.7) }
    })
  const open = ({ title: heading, rows: list, footers: foot, details: lines, still }) => {
    setTitle(heading)
    setLanguage('')
    setQuery('')
    setPos({ chips: 0, actions: 0 })
    setRows(list)
    setFootersSig(foot || [])
    setDetails(styleDetails(lines))
    setTitleFont(fontFor(heading, 'bold'))
    const placedRows = placed().rows
    const sel = placedRows.find((r) => (r.start || r.selected) && !r.divider) || placedRows.find((r) => !r.divider)
    setScroll(0)
    setCur(sel ? sel.i : 0)
    reveal()
    if (still) return
    setOn(false)
    clearTimeout(timer)
    timer = setTimeout(() => setOn(true), 16)
  }
  // The same dialog with new rows or lines, focus staying on the row with the same id.
  const refresh = ({ rows: list, footers: foot, details: lines }) => {
    const was = placed().rows[cur()]
    if (list) setRows(list)
    if (foot) setFootersSig(foot)
    if (lines) setDetails(styleDetails(lines))
    const now = placed().rows
    const same = was ? now.find((r) => !r.divider && r.id === was.id) : null
    const first = now.find((r) => !r.divider)
    setCur(same ? same.i : first ? first.i : 0)
    reveal()
  }
  // A row can name the row Left or Right lands on.
  const jump = (side) => {
    const r = placed().rows[cur()]
    if (r && r.strip) {
      const at = Math.max(0, Math.min(r.items.length - 1, pos()[r.strip] + (side === 'left' ? -1 : 1)))
      setPos({ ...pos(), [r.strip]: at })
      return true
    }
    const to = r && r[side] != null ? placed().rows.findIndex((x) => x.id === r[side]) : -1
    if (to < 0) return true
    setCur(to)
    reveal()
    return true
  }
  const step = (dir) => {
    const list = placed().rows
    for (let i = cur() + dir; i >= 0 && i < list.length; i += dir) {
      if (!list[i].divider) {
        setCur(i)
        reveal()
        return true
      }
    }
    return true
  }

  const contentH = () => placed().contentH + 2 * TRACK.PAD
  // The strip slides along so the pill the cursor is on stays in view.
  const stripShift = (row) => {
    const it = row.items[pos()[row.strip]]
    return it ? Math.max(0, it.x + it.w - STRIP_W) : 0
  }
  return (
    <view
      ref={(n) => {
        n.open = open
        n.setFooters = (f) => setFootersSig(f)
        n.setQuery = (text) => setQuery(text)
        n.query = query
        n.refresh = refresh
        if (props.ref) props.ref(n)
      }}
      width={1920}
      pointerModal
      height={1080}
      transition={tx({ alpha: { duration: on() ? 200 : 0, easing: 'ease' } })}
      alpha={on() ? 1 : 0}
      onFocusChanged={setActive}
      onUp={() => step(-1)}
      onDown={() => step(1)}
      onLeft={() => jump('left')}
      onRight={() => jump('right')}
      onChannelUp={() => {
        if (!filtered()) return false
        setCur(0)
        reveal()
        return true
      }}
      onChannelDown={() => {
        if (!filtered()) return false
        const list = placed().rows
        const to = list.findIndex((r) => r.selected)
        const at = to >= 0 ? to : list.findIndex((r) => !r.strip && !r.divider)
        if (at >= 0) {
          setCur(at)
          reveal()
        }
        return true
      }}
      onEnter={() => {
        const r = placed().rows[cur()]
        if (r && r.strip) {
          const item = r.items[pos()[r.strip]]
          if (!item) return true
          if (r.strip === 'chips') setLanguage(item.code)
          else if (item.search) {
            if (props.onTrackSearch) props.onTrackSearch(query(), setQuery)
          } else if (props.onTrackRow) props.onTrackRow(item.id)
          return true
        }
        if (r && !r.divider && props.onTrackRow) props.onTrackRow(r.id)
        return true
      }}
    >
      <view width={1920} height={1080} color="#000000f2" />
      <view
        x={629}
        transition={tx({ y: { duration: on() ? 300 : 0, easing: 'ease' }, alpha: { duration: on() ? 300 : 0, easing: 'ease' } })}
        y={boxY() + (on() ? 0 : 30)}
        alpha={on() ? 1 : 0}
        width={662}
        height={boxH()}
      >
        <view width={662} height={boxH()} borderRadius={20} color="#00000000" shadow={SHADOW} />
        <view width={662} height={boxH()} borderRadius={20} color={rgba(theme().surface, 0.94)} border={{ width: 1, color: hex(theme().chipBorder.color) }} />
        <view x={1} y={1} width={660} height={viewH()} clipping>
          <view y={-scroll()} width={660} height={contentH()}>
            <text fontFamily={titleFont()} fontSize={30} x={36} y={32.92} maxWidth={588} lineHeight={33} color={theme().onSurface}>
              {title() || ' '}
            </text>
            <view width={660} height={1} y={30 + placed().ruleY} color={theme().os(0.08)} />
            <view>
              <Index each={placed().details}>
                {(dt) => (
                  <text {...fontProps(dt().font)} fontSize={21} x={36} y={dt().ty + dt().y} maxWidth={588} lineHeight={31.5} color={dt().color}>
                    {dt().text}
                  </text>
                )}
              </Index>
            </view>
            <view>
              <For each={rowList.keys()}>
                {(k) => {
                  const row = rowList.item(k)
                  return (
                    <view
                      y={30 + row().y}
                      width={660}
                      height={row().h}
                      onPointerOver={() => !row().divider && cur() !== row().i && setCur(row().i)}
                      transition={{ color: { duration: 150, easing: 'ease-out' } }}
                      color={row().divider ? t().os(0.08) : isCur(row().i) && !row().strip ? rgba(t().focus, 0.2) : '#00000000'}
                    >
                      <Show when={row().strip}>
                        <view x={36} width={STRIP_W} height={row().h} clipping>
                          <view x={-stripShift(row())}>
                            <For each={row().items}>
                              {(it, idx) => (
                                <view
                                  x={it.x}
                                  y={(STRIP_H - PILL_H) / 2}
                                  width={it.w}
                                  height={PILL_H}
                                  borderRadius={22}
                                  transition={{ color: { duration: 150, easing: 'ease-out' } }}
                                  color={isCur(row().i) && pos()[row().strip] === idx() ? rgba(t().focus, 0.45) : it.on ? rgba(t().accent, 0.3) : t().os(0.1)}
                                >
                                  <text fontFamily={fontFor(it.label, 'bold')} fontSize={22} x={18} y={9} maxLines={1} overflowSuffix="" color={it.dimmed ? theme().os(0.7) : t().onSurface}>
                                    {it.label || ' '}
                                  </text>
                                </view>
                              )}
                            </For>
                          </view>
                        </view>
                      </Show>
                      <view alpha={row().divider || row().strip ? 0 : 1} x={36} y={(row().h - 30) / 2} width={30} height={30} src={row().icon} color={row().iconColor} />
                      <text
                        alpha={row().divider || row().strip ? 0 : row().disabled ? 0.4 : 1}
                        fontFamily={row().labelFont}
                        fontSize={24}
                        x={84}
                        y={row().detail ? 23 : 24}
                        maxWidth={540}
                        maxLines={1}
                        overflowSuffix=""
                        color={t().onSurface}
                      >
                        {row().label || ' '}
                      </text>
                      <text alpha={row().detail ? 1 : 0} fontFamily={row().detailFont} fontSize={20} x={84} y={51.28} maxWidth={540} maxLines={1} color={theme().os(0.7)}>
                        {row().detail || ' '}
                      </text>
                    </view>
                  )
                }}
              </For>
            </view>
            <view>
              <Index each={placed().footers}>
                {(f) => (
                  <text fontFamily={footFont} fontSize={18} x={330} y={37.95 + f().y} mountX={0.5} color={theme().os(0.42)}>
                    {f().text}
                  </text>
                )}
              </Index>
            </view>
          </view>
        </view>
      </view>
    </view>
  )
}
