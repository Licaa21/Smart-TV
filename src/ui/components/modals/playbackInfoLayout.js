import $L from '../../../services/i18n.js'
import { cssShift, fontFor } from '../../text.js'
import { theme } from '../../theme.js'
import { textWidth, wrapLines } from '../details/measure.js'

// The Playback Info popup as the details screen has always drawn it: a verdict banner (green for a
// direct play, amber for a stream the server repackages, red for a transcode) with the file's facts as pills on
// its right, a Why card and a Settings that apply card side by side, then the Video, Audio and Subtitle cards,
// and Close under them. It returns what PanelDialog draws: boxes, texts, icons and focusables.
const W = 1300
const PAD = 36
const GAP = 12
const TONE = { direct: '#4caf50', stream: '#f0a73a', transcode: '#e5534b' }
const NOTE_TONE = { tip: '#f0a73a', info: '#4caf50' }
const SECTION_ICON = { file: 'version', video: 'trailer', audio: 'audio', subtitle: 'subtitle' }

// A colour with an alpha of 0 to 1, from a #rrggbb.
const tint = (rgb, a) => rgb + Math.round(a * 255).toString(16).padStart(2, '0')

export const layoutPlaybackInfo = ({ status, info, retry }, t = theme()) => {
  const out = { boxes: [], texts: [], icons: [], focusables: [], w: W, h: 0, fullH: 0, x: Math.round((1920 - W) / 2), y: 0 }
  const text = (k, x, y, str, size, weight, color, extra) => out.texts.push({ k, x, y: y + cssShift(size), t: str, size, font: fontFor(str, weight), color, lh: Math.round(size * 1.3), maxw: 0, ...extra })
  // A paragraph wrapped to a width, line by line. It returns the y under it.
  const para = (k, str, x, y, w, size, weight, color) => {
    const lh = Math.round(size * 1.3)
    wrapLines(str, size, weight, w).forEach((ln, i) => text(`${k}-${i}`, x, y + i * lh, ln, size, weight, color))
    return y + wrapLines(str, size, weight, w).length * lh
  }
  const paraH = (str, w, size, weight) => wrapLines(str, size, weight, w).length * Math.round(size * 1.3)

  text('title', PAD, 26, $L('Playback Info'), 30, 'bold', t.onSurface)
  out.boxes.push({ k: 'rule', x: PAD, y: 78, w: W - 2 * PAD, h: 1, color: t.os(0.12) })
  let y = 94
  const bodyW = W - 2 * PAD

  // A card with its icon and small caps title; `fill` draws its rows from the inner top. Returns the y under it.
  const head = (id, cx, cy, title, icon) => {
    out.icons.push({ k: `${id}-i`, x: cx, y: cy, w: 26, h: 26, src: `icons/d/${icon}.webp`, color: t.accent })
    text(`${id}-h`, cx + 36, cy + 4, String(title).toUpperCase(), 18, 'bold', t.os(0.55), { ls: 1 })
    return cy + 32
  }

  if (!info) {
    const msg = status === 'failed' ? $L('Failed to load') : status === 'empty' ? $L('The server gave no playback information.') : $L('Checking Direct Play capability...')
    text('state', PAD, y + 6, msg, 22, 'regular', t.onSurface)
    y += 52
  } else {
    // The verdict.
    const tone = TONE[info.method] || TONE.direct
    const file = info.sections.find((s) => s.id === 'file')
    const textW = Math.min(Math.round(bodyW * 0.48), Math.max(textWidth(info.title, 28, 'bold'), textWidth(info.summary, 22)))
    const textH = 34 + 4 + paraH(info.summary, textW, 22, 'regular')
    const chipsX0 = 22 + 38 + textW + 20
    const chipsW = bodyW - 22 - chipsX0
    const chips = []
    let row = []
    let rowW = 0
    ;((file && file.lines) || []).forEach((line) => {
      const w = Math.ceil(textWidth(line, 18)) + 24
      if (row.length && rowW + 10 + w > chipsW) {
        chips.push(row)
        row = []
        rowW = 0
      }
      row.push({ line, w })
      rowW += (row.length > 1 ? 10 : 0) + w
    })
    if (row.length) chips.push(row)
    const CHIP_H = 30
    const chipsH = chips.length ? chips.length * CHIP_H + (chips.length - 1) * 6 : 0
    const vh = Math.max(textH, chipsH) + 24
    out.boxes.push({ k: 'verdict', x: PAD, y, w: bodyW, h: vh, r: 14, color: tint(tone, 0.14), bw: 1, bc: tone })
    out.boxes.push({ k: 'dot', x: PAD + 22, y: y + (vh - 20) / 2, w: 20, h: 20, r: 10, color: tone })
    const ty = y + (vh - textH) / 2
    text('method', PAD + 22 + 38, ty, info.title, 28, 'bold', t.onSurface, { lh: 34 })
    para('summary', info.summary, PAD + 22 + 38, ty + 38, textW, 22, 'regular', t.os(0.75))
    chips.forEach((r, ri) => {
      let x = PAD + bodyW - 22 - r.reduce((s, c, i) => s + c.w + (i ? 10 : 0), 0)
      const cy = y + (vh - chipsH) / 2 + ri * (CHIP_H + 6)
      r.forEach((c, ci) => {
        out.boxes.push({ k: `chip${ri}-${ci}`, x, y: cy, w: c.w, h: CHIP_H, r: CHIP_H / 2, color: t.os(0.1) })
        text(`chipt${ri}-${ci}`, x + 12, cy + 3, c.line, 18, 'regular', t.onSurface, { lh: 24 })
        x += c.w + 10
      })
    })
    y += vh + 10

    // Why, and the settings behind it.
    const reasons = info.reasons || []
    const notes = info.notes || []
    if (reasons.length || notes.length) {
      const both = reasons.length > 0 && notes.length > 0
      const cardW = both ? Math.floor((bodyW - GAP) / 2) : bodyW
      const inner = cardW - 36
      const fillReasons = (id, x0, y0) => {
        // Alone a card sets its reasons in two columns, beside the notes it stacks them.
        const cols = both ? 1 : reasons.length > 1 ? 2 : 1
        const colW = Math.floor((inner + 24) / cols) - 24
        const ys = new Array(cols).fill(y0)
        reasons.forEach((r, i) => {
          const c = both ? 0 : i % cols
          const cx = x0 + c * (colW + 24)
          let yy = ys[c] + (both && i ? 8 : 0)
          yy = para(`${id}${i}`, r.description, cx, yy + 4, colW, 22, 'regular', t.onSurface)
          if (r.hint) yy = para(`${id}${i}h`, r.hint, cx, yy + 2, colW, 19, 'regular', t.os(0.6))
          ys[c] = yy
        })
        return Math.max(...ys)
      }
      const fillNotes = (x0, y0) => {
        let yy = y0
        notes.forEach((n, i) => {
          const nx = x0
          const top = yy + 6
          const w = inner
          const body = w - 18 - (n.settingKey ? 40 : 0)
          const titleH = Math.round(22 * 1.3)
          const h = 4 + titleH + paraH(n.text, body, 19, 'regular') + 4
          out.boxes.push({ k: `nb${i}`, x: nx, y: top, w: 4, h, color: NOTE_TONE[n.tone] || NOTE_TONE.info })
          text(`nt${i}`, nx + 18, top + 4, n.title, 22, 'bold', t.onSurface)
          para(`nx${i}`, n.text, nx + 18, top + 4 + titleH, body, 19, 'regular', t.os(0.6))
          if (n.settingKey) {
            text(`nc${i}`, nx + w - 28, top + h / 2 - 22, '›', 36, 'regular', t.os(0.5), { lh: 44 })
            out.focusables.push({ id: `note:${n.settingKey}`, x: nx - 4, y: top - 2, w: w + 8, h: h + 4, r: 10, ring: true })
          }
          yy = top + h
        })
        return yy
      }
      const cards = []
      if (reasons.length) cards.push({ id: 'why', title: $L('Why'), icon: 'menu_info', fill: fillReasons })
      if (notes.length) cards.push({ id: 'notes', title: $L('Settings that apply'), icon: 'admin', fill: (id, x0, y0) => fillNotes(x0, y0) })
      // The cards lay themselves out once to find how tall they are, then are drawn at the row's height.
      const before = { b: out.boxes.length, t: out.texts.length, i: out.icons.length, f: out.focusables.length }
      let bottom = y
      cards.forEach((c, ci) => {
        const cx = PAD + ci * (cardW + GAP)
        const top = head(c.id, cx + 18, y + 12, c.title, c.icon)
        bottom = Math.max(bottom, c.fill(c.id, cx + 18, top - 2) + 14)
      })
      // The card backgrounds go under what was drawn on them.
      const backs = cards.map((c, ci) => ({ k: `card-${c.id}`, x: PAD + ci * (cardW + GAP), y, w: cardW, h: bottom - y, r: 14, color: t.os(0.05) }))
      out.boxes.splice(before.b, 0, ...backs)
      y = bottom + 10
    }

    // Video, audio and subtitle, side by side.
    const tracks = info.sections.filter((s) => s.id !== 'file')
    if (tracks.length) {
      const cardW = Math.floor((bodyW - GAP * (tracks.length - 1)) / tracks.length)
      const heights = tracks.map((s) => 12 + 32 + s.lines.reduce((sum, ln) => sum + 4 + paraH(ln, cardW - 36, 22, 'regular'), 0) + 14)
      const h = Math.max(...heights)
      tracks.forEach((s, i) => {
        const cx = PAD + i * (cardW + GAP)
        out.boxes.push({ k: `card-${s.id}`, x: cx, y, w: cardW, h, r: 14, color: t.os(0.05) })
        let yy = head(s.id, cx + 18, y + 12, s.title, SECTION_ICON[s.id] || 'version')
        s.lines.forEach((ln, li) => {
          yy = para(`${s.id}${li}`, ln, cx + 18, yy + 4 - 2, cardW - 36, 22, 'regular', t.onSurface)
        })
      })
      y += h + 10
    }
  }

  // Close, and Retry when the server said nothing.
  out.boxes.push({ k: 'rule2', x: PAD, y: y + 2, w: bodyW, h: 1, color: t.os(0.12) })
  y += 16
  const buttons = []
  if (status === 'failed' || status === 'empty') buttons.push({ id: 'retry', label: $L('Retry') })
  buttons.push({ id: 'close', label: $L('Close') })
  const made = buttons.map((b) => ({ ...b, w: Math.max(140, 80 + Math.ceil(textWidth(b.label, 20, 'bold'))) }))
  let bx = Math.round((W - made.reduce((s, b) => s + b.w, 0) - 16 * (made.length - 1)) / 2)
  made.forEach((b) => {
    out.focusables.push({ id: b.id, x: bx, y, w: b.w, h: 54, r: 16, fill: true, focusFill: t.accent, focusEdge: t.onSurface })
    out.boxes.push({ k: `btn-${b.id}`, x: bx, y, w: b.w, h: 54, r: 16, color: t.os(0.1) })
    text(`btn-${b.id}t`, bx + (b.w - textWidth(b.label, 20, 'bold')) / 2, y + 14, b.label, 20, 'bold', t.onSurface, { id: b.id, inkOn: t.onAccent, lh: 26 })
    bx += b.w + 16
  })
  y += 54 + 22
  out.fullH = y
  out.h = Math.min(y, 980)
  out.y = Math.round((1080 - out.h) / 2)
  return out
}
