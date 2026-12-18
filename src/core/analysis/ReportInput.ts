import type { AnalysisRules } from './AnalysisRules'
import type { AnalysisSong } from './AnalysisSong'
import type { PassageTake } from './PassageTake'
import type { TakeAnalysis } from './TakeAnalysis'

/** What a song's report is worked out from. */
export interface ReportInput {
  readonly song: AnalysisSong
  readonly takes: readonly PassageTake[]
  readonly analyses: readonly TakeAnalysis[]
  readonly rules: AnalysisRules
  /** The "New session after" setting. */
  readonly gapMs: number
  /** The attack spread a tempo holds within (Settings → MIDI → Advanced). */
  readonly holdLimitMs: number
  /** When the keyboard was last calibrated, epoch ms. */
  readonly calibratedAt: number | null
  /** The passage opened, by its key; null for the song's list alone. */
  readonly passage: string | null
}
