import type { AnalysisSong } from './AnalysisSong'
import { ENOUGH } from './ENOUGH'
import { figureOf } from './figureOf'
import { localTempos } from './localTempos'
import type { LoopAnalysis } from './LoopAnalysis'
import { loopOnsets, type Onset } from './loopOnsets'

/** A loop's tempo against the song's at the tempo set. */
export interface LoopTempo {
  /** In percent: 98 is 2% slower. */
  readonly average: number
  /** How much it varies from beat to beat, in percent either side; null with too few beats. */
  readonly variation: number | null
  /** The second half's tempo less the first's, in percent: negative is slowing down. */
  readonly drift: number | null
}

/** Null with too few notes to say. */
export function loopTempo(loop: LoopAnalysis, song: AnalysisSong): LoopTempo | null {
  const onsets = loopOnsets(loop, song)
  const average = tempoOf(onsets, loop.tempoPercent)
  if (average === null) return null
  const half = ((onsets[0] as Onset).sec + (onsets[onsets.length - 1] as Onset).sec) / 2
  // A moment in the middle belongs to both.
  const first = onsets.filter((o) => o.sec <= half)
  const second = onsets.filter((o) => o.sec >= half)
  const before = tempoOf(first, loop.tempoPercent)
  const after = tempoOf(second, loop.tempoPercent)
  const local = figureOf(localTempos(loop, song).map((t) => t.percent))
  return {
    average,
    variation: local === null || local.count < ENOUGH.onsets ? null : local.spread,
    drift: before === null || after === null ? null : after - before,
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
