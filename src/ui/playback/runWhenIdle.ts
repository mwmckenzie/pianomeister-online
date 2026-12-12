/** Idle time a step needs left in the frame before it starts, ms. */
const STEP_MS = 4
/** Without idle callbacks (Safari): one step per this many ms. */
const FALLBACK_EVERY_MS = 20
/** A step runs at least this often, even on a page that is never idle. */
const LATEST_MS = 250

/**
 * Runs `step` in the browser's idle time between frames until it returns true (milestone 11
 * Phase 4: work for the playlist seam, spread out so no frame waits for it); 'later' ends this
 * idle period's steps. Returns a cancel.
 */
export function runWhenIdle(step: () => boolean | 'later'): () => void {
  let cancelled = false
  let handle = 0
  const idle = typeof window.requestIdleCallback === 'function'
  const next = () => {
    if (cancelled) return
    handle = idle
      ? window.requestIdleCallback(run, { timeout: LATEST_MS })
      : window.setTimeout(() => run(null), FALLBACK_EVERY_MS)
  }
  const run = (deadline: IdleDeadline | null) => {
    if (cancelled) return
    // Timed out on a busy page: one step anyway, so the work can't starve.
    const forced = deadline === null || deadline.didTimeout
    if (forced) {
      if (step() === true) return
    } else {
      while (deadline.timeRemaining() > STEP_MS) {
        const done = step()
        if (done === true) return
        if (done === 'later') break
      }
    }
    next()
  }
  next()
  return () => {
    cancelled = true
    if (idle) window.cancelIdleCallback(handle)
    else window.clearTimeout(handle)
  }
}
