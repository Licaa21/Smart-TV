// Where the Seerr episode popup puts things at 1080p. The popup is the old app's: a panel 1180 wide with the episode's
// number and series on top, its title, the still on the left and the facts, the description, the guest stars and the
// people behind it on the right, and the Back hint under them. Sizes are the old stylesheet's, in pixels of the 1920 screen.

export const EP = {
  W: 1180,
  PAD_X: 48,
  PAD_TOP: 40,
  PAD_BOTTOM: 28,
  HEAD_H: 34,
  TITLE_GAP: 14,
  TITLE_LH: 52,
  TITLE_SIZE: 44,
  TITLE_MAX_LINES: 2,
  BODY_GAP: 22,
  STILL_W: 400,
  STILL_H: 225,
  INFO_GAP: 40,
  CHIP_H: 44,
  CHIPS_H: 56,
  DESC_SIZE: 24,
  DESC_LH: 36,
  // Up and down read a long description two lines at a time.
  DESC_STEP: 72,
  CAST_W: 124,
  CAST_GAP: 8,
  CAST_CARD_H: 152,
  CAST_HEAD_GAP: 14,
  CAST_HEAD_H: 20,
  CAST_ROW_GAP: 6,
  CREDIT_LH: 26,
  CREDIT_GAP: 4,
  CREDIT_LABEL_W: 130,
  HINT_GAP: 20,
  HINT_H: 30,
  MAX_H: 900,
}
EP.INFO_X = EP.PAD_X + EP.STILL_W + EP.INFO_GAP
EP.INFO_W = EP.W - EP.INFO_X - EP.PAD_X
EP.TITLE_W = EP.W - 2 * EP.PAD_X
EP.CAST_H = EP.CAST_HEAD_GAP + EP.CAST_HEAD_H + EP.CAST_ROW_GAP + EP.CAST_CARD_H
EP.CREDITS_PAD = 14 + 12

// How tall everything is for what this episode has. `lines(text, size, weight, width)` counts the lines a paragraph
// wraps to, `chips` is how many fact chips there are, `stars` how many guest stars and `credits` how many people rows.
export const layoutEpisode = ({ title, description, chips, stars, credits, lines }) => {
  const titleLines = Math.min(EP.TITLE_MAX_LINES, Math.max(1, lines(title, EP.TITLE_SIZE, 'bold', EP.TITLE_W)))
  const titleY = EP.PAD_TOP + EP.HEAD_H + EP.TITLE_GAP
  const titleH = titleLines * EP.TITLE_LH
  const bodyY = titleY + titleH + EP.BODY_GAP
  const chipsH = chips ? EP.CHIPS_H : 0
  const castH = stars ? EP.CAST_H : 0
  const creditsH = credits ? EP.CREDITS_PAD + credits * (EP.CREDIT_GAP + EP.CREDIT_LH) : 0
  const hintH = EP.HINT_GAP + EP.HINT_H
  // The description takes what the panel has left under its limit, never less than three lines.
  const descContentH = description ? lines(description, EP.DESC_SIZE, 'regular', EP.INFO_W) * EP.DESC_LH : 0
  const room = Math.max(3 * EP.DESC_LH, EP.MAX_H - (bodyY + chipsH + castH + creditsH + hintH + EP.PAD_BOTTOM))
  const descH = Math.min(descContentH, room)
  const infoH = chipsH + descH + castH + creditsH
  const bodyH = Math.max(EP.STILL_H, infoH)
  const H = bodyY + bodyH + hintH + EP.PAD_BOTTOM
  const descY = bodyY + chipsH
  const castY = descY + descH
  return {
    H,
    titleY,
    titleH,
    bodyY,
    chipsY: bodyY,
    descY,
    descH,
    descMaxScroll: Math.max(0, descContentH - descH),
    castY,
    creditsY: castY + castH,
    hintY: H - EP.PAD_BOTTOM - EP.HINT_H,
  }
}

// The guest star cards in a row, from the left.
export const castX = (i) => i * (EP.CAST_W + EP.CAST_GAP)
export const castContentW = (n) => (n ? n * EP.CAST_W + (n - 1) * EP.CAST_GAP : 0)
