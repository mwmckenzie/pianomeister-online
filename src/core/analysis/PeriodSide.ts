import type { BarFigures } from './BarFigures'
import type { NoteFigures } from './NoteFigures'

/** One side of a comparison of two stretches of practice. */
export interface PeriodSide {
  /** Its first loop, epoch ms. */
  readonly at: number
  readonly tempoPercent: number
  readonly loops: number
  /** Of all that was practised, hand by hand left out. */
  readonly bars: readonly BarFigures[]
  readonly notes: readonly NoteFigures[]
}
