import { ENOUGH } from './ENOUGH'
import type { ReportCell } from './ReportCell'

/** Closer to the song's time than this is on time, ms. */
const ON_TIME_MS = 50
/** Ending this much away from where it started is worth telling at any rate, ms. */
const MOVED_MS = 500
/** A change of offset this early in the time through is the start settling. */
const SETTLING_SHARE = 0.25
/** Ending this close to how far a player can be followed, the figure may be too small, ms. */
const NEAR_LIMIT_MS = 500
const KEPT = 'then kept to the tempo'

/** One time through in words: how it started and what became of its tempo, or why neither is said. */
export function timeThroughText(
  cell: ReportCell,
): { readonly start: string; readonly drift: string } | { readonly instead: string } {
  if (cell.result === 'unclear') return { instead: "Couldn't line this one up" }
  if (cell.result === 'below') return { instead: 'Too little played to measure' }
  const { tempo } = cell
  if (tempo === null) return { instead: 'Too few notes to tell the tempo' }
  const { startMs, endMs, drift, caughtUp, limitMs, step } = tempo
  const start = placeOf(startMs)
  if (drift === null) return { start, drift: 'too short to tell' }
  if (caughtUp)
    return { start, drift: startMs > 0 ? 'then caught up' : 'then eased back to the song' }
  if (Math.abs(drift) < ENOUGH.steadyPercent) {
    // Over a long passage even a small rate, or one slip, adds up: say where it came from.
    if (step === null || Math.abs(endMs - startMs) < MOVED_MS) return { start, drift: KEPT }
    const moved = step.afterMs - step.beforeMs
    if (Math.abs(moved) < MOVED_MS) return { start, drift: KEPT }
    if (step.at <= SETTLING_SHARE) {
      return { start, drift: `settled ${placeOf(step.afterMs)}, ${KEPT}` }
    }
    if (step.sudden) {
      const by = lengthOf(moved)
      const jump = moved < 0 ? `jumped ${by} ahead` : `fell ${by} behind`
      return { start, drift: `${jump} at bar ${step.bar}, ${KEPT}` }
    }
    const how = moved < 0 ? 'moved ahead' : 'fell behind'
    const end = placeOf(endMs)
    return { start, drift: `gradually ${how} around bar ${step.bar}: ${end} by the end` }
  }
  const rate = `${Math.abs(drift).toFixed(1)}% ${drift > 0 ? 'fast' : 'slow'}`
  const past = drift > 0 ? endMs <= -ON_TIME_MS : endMs >= ON_TIME_MS
  if (past) {
    const how = drift > 0 ? 'ran ahead' : 'fell behind'
    // Nobody is followed further than the limit, so both figures may be too small there.
    const sure = limitMs - NEAR_LIMIT_MS
    if (Math.abs(endMs) >= sure) {
      const side = drift > 0 ? 'ahead' : 'behind'
      return { start, drift: `then ${how}: more than ${lengthOf(sure)} ${side} by the end` }
    }
    return { start, drift: `then ${how}: ${lengthOf(endMs)} by the end (${rate})` }
  }
  const how = drift > 0 ? 'sped up' : 'slowed down'
  return { start, drift: `then ${how}: ${placeOf(endMs)} by the end (${rate})` }
}

/** "1.4 s", or "240 ms" below half a second. */
function lengthOf(ms: number): string {
  const off = Math.abs(ms)
  return off < 500 ? `${Math.round(off)} ms` : `${(off / 1000).toFixed(1)} s`
}
const placeOf = (ms: number): string =>
  Math.abs(ms) < ON_TIME_MS ? 'on time' : `${lengthOf(ms)} ${ms > 0 ? 'late' : 'early'}`
