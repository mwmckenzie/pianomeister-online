import type { MeasureValues } from './MeasureValues'
import type { ReportCell } from './ReportCell'
import type { SpreadCause } from './SpreadCause'

/** A session of a passage as the page shows it. */
export interface ReportSession {
  /** Epoch ms. */
  readonly at: number
  /** The middle loop's tempo, of the measured ones if any. */
  readonly tempoPercent: number
  /** How many times through were measured, were below the minimum, and couldn't be lined up. */
  readonly kept: number
  readonly below: number
  readonly unclear: number
  /** Each time through, in order. */
  readonly cells: readonly ReportCell[]
  /** Its middle loop's figures; with fewer than ENOUGH.loops measured, all null. */
  readonly values: MeasureValues
  /** What most of its attack spread comes from, where that can be said. */
  readonly cause: SpreadCause | null
}
