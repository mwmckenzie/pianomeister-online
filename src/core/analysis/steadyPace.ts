import type { Onset } from './loopOnsets'
import { PACE } from './PACE'
import { quantile } from './quantile'

/**
 * The rate at which the offsets usually grow, ms a second of the song: the middle one from each
 * moment to a few beats on, so that a pause or two don't count.
 */
export function steadyPace(onsets: readonly Onset[]): number {
  const rates: number[] = []
  let to = 0
  onsets.forEach((own) => {
    const reach = own.sec + PACE.nearBeats * own.beatSec * 0.999
    while (to < onsets.length && (onsets[to] as Onset).sec < reach) to++
    const other = onsets[to]
    if (other !== undefined) rates.push((other.offsetMs - own.offsetMs) / (other.sec - own.sec))
  })
  return rates.length === 0 ? 0 : quantile(rates, 0.5)
}
