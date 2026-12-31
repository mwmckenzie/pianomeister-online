import type { PassageReport } from './PassageReport'
import type { PassageSummary } from './PassageSummary'

/** What the analysis page shows of a song: its passages, and the one opened. */
export interface SongReport {
  /** The most recently practised first. */
  readonly passages: readonly PassageSummary[]
  readonly passage: PassageReport | null
}
