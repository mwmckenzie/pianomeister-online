import type { LoopRange } from '../transport/LoopRange'

/**
 * What one time through a loop, or through a phrase without one, can be used for (milestone 18).
 * Worked out from the take each time and never stored in it: it says nothing about what is kept,
 * which is always everything. Times through with nothing of the song played aren't listed.
 */
export interface TakeLoop extends LoopRange {
  /** Which time through it was, as matchTake counts them. */
  readonly pass: number
  /** Its start, in 0.1 ms since the take's. */
  readonly at: number
  /**
   * - `measured`: enough was played, and it lines up with the song.
   * - `below`: fewer notes than the minimum were played.
   * - `unclear`: enough was played, but it couldn't be lined up. Nothing more is said of it: a low
   *   count here would read as playing badly, when it's the app that can't tell.
   */
  readonly result: 'measured' | 'below' | 'unclear'
}
