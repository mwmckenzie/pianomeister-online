import type { MeasureValues } from './MeasureValues'

/** A measured time through, for the lines drawn loop by loop. */
export interface ReportLoop {
  readonly at: number
  /** Index into the report's sessions. */
  readonly session: number
  readonly tempoPercent: number
  readonly values: MeasureValues
}
