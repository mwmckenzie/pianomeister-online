import type { MeasureValues } from './MeasureValues'

/** The times through at one tempo, of one session or of several. */
export interface TempoGroup {
  /** How many were measured. */
  readonly loops: number
  /** The middle one's figures; with fewer than ENOUGH.loops, all null. */
  readonly values: MeasureValues
}
