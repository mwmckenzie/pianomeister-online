import type { ReportCell } from './ReportCell'
import type { SessionTempo } from './SessionTempo'

/** A session of a passage as the page shows it. */
export interface ReportSession {
  /** Epoch ms. */
  readonly at: number
  /** The tempos it played, the slowest first. */
  readonly tempi: readonly SessionTempo[]
  /** How many times through were measured, were below the minimum, and couldn't be lined up. */
  readonly kept: number
  readonly below: number
  readonly unclear: number
  /** Each time through, in order. */
  readonly cells: readonly ReportCell[]
}
