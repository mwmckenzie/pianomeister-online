import type { MeasureValues } from './MeasureValues'

/** A session of a passage as the page shows it. */
export interface ReportSession {
  /** Epoch ms. */
  readonly at: number
  /** The middle loop's tempo, of the kept ones if any. */
  readonly tempoPercent: number
  readonly kept: number
  readonly below: number
  /** Each time through, in order: a kept one's attack spread (null if it had none), or below. */
  readonly cells: readonly (
    | { readonly kept: true; readonly spread: number | null }
    | {
        readonly kept: false
      }
  )[]
  /** Its middle loop's figures; with fewer than ENOUGH.loops kept, all null. */
  readonly values: MeasureValues
}
