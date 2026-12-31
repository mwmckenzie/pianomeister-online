import { ENOUGH } from './ENOUGH'
import type { LoopTempo } from './loopTempo'

/**
 * Whether a high drift is borne out by the tempo from note to note. If it isn't, the figure isn't
 * shown: the player was followed to the wrong place, or hurried and waited by turns, which no one
 * figure tells. A low one isn't checked: pauses alone put the two several percent apart.
 */
export function driftAgrees({ drift, intervals }: Pick<LoopTempo, 'drift' | 'intervals'>): boolean {
  if (drift === null || Math.abs(drift) <= ENOUGH.highDrift) return true
  if (intervals === null) return false
  const apart = Math.abs(drift - intervals)
  return apart <= ENOUGH.driftApart * Math.max(Math.abs(drift), Math.abs(intervals))
}
