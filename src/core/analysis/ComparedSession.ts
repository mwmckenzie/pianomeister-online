import type { MeasureValues } from './MeasureValues'

/** A session's middle time through at the chosen tempo. */
export interface ComparedSession {
  /** Epoch ms. */
  readonly at: number
  readonly values: MeasureValues
}
