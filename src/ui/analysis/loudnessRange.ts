import { quantile } from '@/core/analysis/quantile'

export interface LoudnessRange {
  readonly lo: number
  readonly hi: number
  readonly ticks: readonly number[]
}

const LEAST = 30

/**
 * The scale of a loudness chart, in tens. `most` fits it to all but the wildest fiftieth at either
 * end: a few very soft presses would squeeze the rest, and are marked at the edge instead.
 */
export function loudnessRange(values: readonly number[], most = false): LoudnessRange {
  if (values.length === 0) return { lo: 60, hi: 110, ticks: [60, 70, 80, 90, 100, 110] }
  const share = most ? 0.02 : 0
  let lo = Math.floor(quantile(values, share) / 10) * 10
  let hi = Math.ceil(quantile(values, 1 - share) / 10) * 10
  while (hi - lo < LEAST) {
    if (hi < 130) hi += 10
    if (hi - lo < LEAST && lo > 0) lo -= 10
  }
  const step = hi - lo > 60 ? 20 : 10
  const ticks: number[] = []
  for (let t = lo; t <= hi; t += step) ticks.push(t)
  return { lo, hi, ticks }
}
