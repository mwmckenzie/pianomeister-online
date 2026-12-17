import type { LoopRange } from '../transport/LoopRange'

/**
 * What became of one time through a loop, or through a phrase without one (milestone 18). Times
 * through with no note matched aren't listed, but with the developer switch.
 */
export interface TakeLoop extends LoopRange {
  /** Which time through it was, as matchTake counts them. */
  readonly pass: number
  /** Its start, in 0.1 ms since the take's. */
  readonly at: number
  /** Written notes of the hands practised that were played. */
  readonly matched: number
  /** Written notes of the hands practised, in all of it: one cut short isn't measured by less. */
  readonly total: number
  /** Enough was played: its input is in the take. Otherwise this line is all there is of it. */
  readonly kept: boolean
}
