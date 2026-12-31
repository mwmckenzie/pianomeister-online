import { followLimitMs } from '../play/followLimitMs'
import type { AnalysisSong } from './AnalysisSong'
import { ENOUGH } from './ENOUGH'
import { figureOf } from './figureOf'
import { intervalTempo } from './intervalTempo'
import { localTempos } from './localTempos'
import type { LoopAnalysis } from './LoopAnalysis'
import { loopOnsets, type Onset } from './loopOnsets'
import { type OffsetStep, offsetStep } from './offsetStep'
import { quantile } from './quantile'
import { settledFrom } from './settledFrom'

/** A loop's tempo against the song's at the tempo set. */
export interface LoopTempo {
  /** In percent: 98 is 2% slower. */
  readonly average: number
  /** How much it varies from beat to beat, in percent either side; null with too few beats. */
  readonly variation: number | null
  /** How far from the song it started, ms: positive is late. Of the whole opening if it was off. */
  readonly startMs: number
  /** …and how far it was at the end. */
  readonly endMs: number
  /**
   * How fast the player pulled ahead of the song (positive) or fell behind it once settled after the
   * start, in percent of the tempo set; null with too few notes to say.
   */
  readonly drift: number | null
  /** The tempo from note to note over the same stretch, the same way as the drift (intervalTempo). */
  readonly intervals: number | null
  /** How far from the song the player could be followed, ms: near it, `endMs` may be too small. */
  readonly limitMs: number
  /** Where the offset changed, for a time through without a drift. */
  readonly step: OffsetStep | null
  /** Started off the song's time, got back to it and stayed with it. */
  readonly caughtUp: boolean
}

/** Null with too few notes to say. */
export function loopTempo(loop: LoopAnalysis, song: AnalysisSong): LoopTempo | null {
  const onsets = loopOnsets(loop, song)
  const average = tempoOf(onsets, loop.tempoPercent)
  if (average === null) return null
  const [first] = onsets as [Onset, ...Onset[]]
  const last = onsets[onsets.length - 1] as Onset
  const local = figureOf(localTempos(loop, song).map((t) => t.percent))
  const middle = (of: readonly Onset[]) =>
    quantile(
      of.map((o) => o.offsetMs),
      0.5,
    )
  const startOver = (beats: number) =>
    middle(
      onsets.filter(
        (o, i) => i < ENOUGH.onsets || o.sec - first.sec < beats * first.beatSec * 0.999,
      ),
    )
  // A slip in the first bars is a late start too, though the very first notes were on time.
  const quarter = (last.sec - first.sec) / first.beatSec / 4
  const edge = Math.min(Math.max(quarter, ENOUGH.startBeats), ENOUGH.edgeBeats)
  const openingMs = startOver(edge)
  const endMs = middle(
    onsets.filter(
      (o, i) =>
        i >= onsets.length - ENOUGH.onsets || last.sec - o.sec < edge * first.beatSec * 0.999,
    ),
  )
  const offMs = Math.max(
    ENOUGH.offMs,
    (ENOUGH.offBeats * first.beatSec * 100_000) / loop.tempoPercent,
  )
  const startedOff = Math.abs(openingMs) > offMs
  const rest = startedOff ? onsets.slice(settledFrom(onsets, openingMs)) : onsets
  const settled = tempoOf(rest, loop.tempoPercent)
  const between = intervalTempo(rest, loop.tempoPercent)
  const long = last.sec - first.sec >= ENOUGH.driftBeats * first.beatSec * 0.999
  const drift = long && settled !== null ? settled - 100 : null
  const caughtUp =
    startedOff &&
    drift !== null &&
    Math.abs(drift) < ENOUGH.steadyPercent &&
    Math.abs(endMs) <= offMs
  // Moving towards the song or past it, the opening says how far off it was; moving away, the
  // opening has some of the drift in it already.
  const closing = openingMs * (average - 100) > 0
  return {
    average,
    variation: local === null || local.count < ENOUGH.onsets ? null : local.spread,
    startMs: startedOff && (closing || caughtUp) ? openingMs : startOver(ENOUGH.startBeats),
    endMs,
    drift,
    intervals: between === null ? null : between - 100,
    limitMs: followLimitMs(((last.sec - first.sec) * 100_000) / loop.tempoPercent),
    step: offsetStep(onsets),
    caughtUp,
  }
}

/** The tempo these moments were played at: how fast their offsets grow, by the best straight line. */
function tempoOf(onsets: readonly Onset[], tempoPercent: number): number | null {
  const first = onsets[0]
  const last = onsets[onsets.length - 1]
  if (first === undefined || last === undefined || onsets.length < ENOUGH.onsets) return null
  if (last.sec - first.sec < ENOUGH.tempoBeats * first.beatSec * 0.999) return null
  const times = onsets.map((o) => (o.sec * 100_000) / tempoPercent)
  const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length
  const meanTime = mean(times)
  const meanOffset = mean(onsets.map((o) => o.offsetMs))
  let together = 0
  let apart = 0
  onsets.forEach((onset, i) => {
    const time = (times[i] as number) - meanTime
    together += time * (onset.offsetMs - meanOffset)
    apart += time * time
  })
  const slope = together / apart
  return slope <= -1 ? null : 100 / (1 + slope)
}
