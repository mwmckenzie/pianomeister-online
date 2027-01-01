import type { LoopRange } from '../transport/LoopRange'

/**
 * A song that is only some bars of another, which keep their numbers (listen-back, milestone 20).
 * What is before the first bar belongs to it, and what is after the last one to that: playing it
 * from its first bar, or looping all of it, leaves nothing out.
 */
export interface BarPassage extends LoopRange {
  /** Where the first bar starts and the last one ends on the grid. */
  readonly startTick: number
  readonly endTick: number
}
