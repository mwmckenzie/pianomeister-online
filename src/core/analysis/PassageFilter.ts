import type { CompareRange } from './CompareRange'

/** What the player picked on a passage's page (milestone 19); null is the default. */
export interface PassageFilter {
  /** The primary session, by its start (epoch ms): the latest with something to measure. */
  readonly primaryAt: number | null
  /** The one the primary session has most measured times through at. */
  readonly tempoPercent: number | null
  readonly range: CompareRange
}
