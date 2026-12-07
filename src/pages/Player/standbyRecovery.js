// Brings Tizen playback back after standby when the restore did not (or could not). The TV can wake
// before the network does, so one failed reload is not the end: it is tried again on a backoff, a key
// press tries at once, and a reload that finishes late still clears the error it was answered with.
// The player hands in what to reload and what to show.

// A reload gets this long before it is given up on, since a request in flight when the TV powers off
// stays unsettled for the whole outage.
export const RELOAD_TIMEOUT_MS = 12000
// Between retries after a reload timed out or failed. The last delay repeats.
const RETRY_DELAYS = [5000, 10000, 20000]
const RETRY_MAX_DELAY_MS = 30000
export const retryDelay = (attempt) => RETRY_DELAYS[attempt] ?? RETRY_MAX_DELAY_MS
// A reload younger than this is taken to be working, even after the timeout put the error up: a second
// one on top would only restart the transcode the first is waiting for. An older one is taken to be
// dead, which is what a frozen TV leaves behind.
export const STILL_RUNNING_MS = 45000
// How soon a retry that found a reload still running looks again.
export const RECHECK_MS = 3000

// reload(overtaken) starts one reload and answers true (playing), false (failed) or null (Back, another
// item or a newer reload overtook it; the newer one has the outcome). overtaken() says so while it runs.
// onFailed() shows the error, onRecovered() takes it down. log(text, data) is the diagnostic report.
export const createStandbyRecovery = ({
  reload,
  onFailed,
  onRecovered,
  log = () => {},
  now = Date.now,
  later = setTimeout,
  cancel = clearTimeout,
}) => {
  let inFlight = false
  let runningSince = 0
  let retryTimer = null
  let stopped = false
  let run = 0

  const clearRetry = () => {
    if (retryTimer) cancel(retryTimer)
    retryTimer = null
  }

  const attempt = (n = 0) => {
    if (stopped) return
    if (inFlight) {
      log('Standby diag: recovery skipped, already in flight', { attempt: n })
      return
    }
    if (runningSince && now() - runningSince < STILL_RUNNING_MS) {
      log('Standby diag: recovery waits, an earlier reload is still running', { attempt: n, runningForMs: now() - runningSince })
      // A scheduled retry and a key press alike look again shortly, so recovery is never left without a
      // next step if the running reload never settles. A success clears this timer.
      clearRetry()
      retryTimer = later(() => attempt(n), RECHECK_MS)
      return
    }
    inFlight = true
    const mine = ++run
    const startedAt = now()
    runningSince = startedAt
    const reloading = Promise.resolve(reload(() => mine !== run)).catch(() => false)
    const settled = () => {
      if (runningSince === startedAt) runningSince = 0
    }
    reloading.then(settled, settled)
    let timer = null
    const timedOut = new Promise((resolve) => {
      timer = later(() => resolve(false), RELOAD_TIMEOUT_MS)
    })
    Promise.race([reloading, timedOut]).then((reloaded) => {
      cancel(timer)
      inFlight = false
      log('Standby diag: reload result', { reloaded, attempt: n, tookMs: now() - startedAt })
      if (stopped || reloaded === null) return
      if (reloaded) {
        onRecovered()
        clearRetry()
        return
      }
      onFailed()
      // The reload keeps running after the timeout gives up on it (a heavy transcode, a network still
      // catching up), so a late success still takes the error down.
      reloading.then((late) => {
        if (stopped || !late) return
        log('Standby diag: reload late result', { late, attempt: n, tookMs: now() - startedAt })
        onRecovered()
        clearRetry()
      })
      // A timer does not fire while the TV is truly frozen, so a key press is what covers that case.
      const delay = retryDelay(n)
      log('Standby diag: reload retry scheduled', { nextAttempt: n + 1, delay })
      clearRetry()
      retryTimer = later(() => attempt(n + 1), delay)
    })
  }

  return {
    run: attempt,
    // A key press says the engine is running again, so the wait for a timer is skipped.
    manual: () => {
      log('Standby diag: manual retry triggered by key press', {})
      clearRetry()
      attempt(0)
    },
    // A reload is under way, or one started less than STILL_RUNNING_MS ago that has not settled.
    reloading: () => inFlight || (runningSince !== 0 && now() - runningSince < STILL_RUNNING_MS),
    // Another item started: a retry waiting or a reload running belongs to the one before.
    forget: () => {
      clearRetry()
      run += 1
      inFlight = false
      runningSince = 0
    },
    stop: () => {
      stopped = true
      clearRetry()
    },
  }
}
