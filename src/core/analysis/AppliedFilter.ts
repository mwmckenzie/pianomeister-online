import type { CompareRange } from './CompareRange'

/** What a passage's page shows, the defaults filled in. Sessions are indexes, oldest first. */
export interface AppliedFilter {
  readonly primary: number
  /** Null where the primary session has no tempo with enough measured times through. */
  readonly tempoPercent: number | null
  readonly range: CompareRange
  /** The earlier sessions in the time range, whatever tempos they played. */
  readonly compared: readonly number[]
}
