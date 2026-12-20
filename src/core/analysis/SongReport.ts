import type { PassageReport } from './PassageReport'
import type { PassageSummary } from './PassageSummary'

/** What the analysis page shows of a song: its passages, and the one opened. */
export interface SongReport {
  /** The most recently practised first. */
  readonly passages: readonly PassageSummary[]
  readonly passage: PassageReport | null
  /** Since the last calibration, if most times through were below the minimum. */
  readonly calibration: { readonly below: number; readonly loops: number } | null
}
