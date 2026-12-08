// The waits of the screens that follow focus closely: Home's Modern rows, Search and Seerr.
export const FOCUS_SETTLE_MS = 150
export const FOCUS_MOVING_FADE_MS = 300

// When a backdrop is asked for, and when the one on screen leaves. Focus has to rest settleMs on a
// title for its picture to be asked for. With fadeWhileMovingMs set, focus that keeps moving that long
// takes the picture on screen away, so it is not left behind a title it does not belong to.
// The two waits are read off `opts` at each move, so a screen can change them while it is up.
export const backdropTimers = (opts) => {
  const { ask, drop } = opts
  let settle = null
  let moving = null
  // A picture was drawn, or there is nothing left to leave.
  const stopMoving = () => {
    clearTimeout(moving)
    moving = null
  }
  return {
    // Focus came to a picture not yet drawn, with `onScreen` saying another one shows.
    move(url, onScreen) {
      clearTimeout(settle)
      if (opts.fadeWhileMovingMs > 0 && onScreen && !moving) {
        moving = setTimeout(() => {
          moving = null
          drop()
        }, opts.fadeWhileMovingMs)
      }
      settle = setTimeout(() => {
        stopMoving()
        ask(url)
      }, opts.settleMs)
    },
    // Cleared, or back on the picture shown: nothing is waited for.
    rest() {
      clearTimeout(settle)
      stopMoving()
    },
    stopMoving,
  }
}
