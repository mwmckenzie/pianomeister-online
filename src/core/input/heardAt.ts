/** What AudioContext.getOutputTimestamp() gives: one moment on both clocks. */
export interface OutputStamp {
  /** Audio clock, seconds. */
  readonly contextTime?: number
  /** The page's clock (performance.now's), ms. */
  readonly performanceTime?: number
}

/**
 * The audio time the player was hearing at `atMs` on the page's clock, in seconds.
 *
 * getOutputTimestamp() says which audio is at the speakers now, so the output latency is already
 * in it: NEVER subtract the latency again here (measured in milestone 17: every note would be about
 * 40 ms off). Only where the browser gives no stamp (missing, or zeros until sound has run) does
 * `audibleNow` stand in: currentTime − outputLatency, read at `nowMs`.
 */
export function heardAt(
  atMs: number,
  stamp: OutputStamp | null,
  fallback: { readonly audibleNow: number; readonly nowMs: number },
): number {
  const { contextTime = 0, performanceTime = 0 } = stamp ?? {}
  return contextTime > 0 && performanceTime > 0
    ? contextTime + (atMs - performanceTime) / 1000
    : fallback.audibleNow + (atMs - fallback.nowMs) / 1000
}
