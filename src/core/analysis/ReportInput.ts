import type { AnalysisRules } from './AnalysisRules'
import type { AnalysisSong } from './AnalysisSong'
import type { PassageFilter } from './PassageFilter'
import type { PassageTake } from './PassageTake'
import type { TakeAnalysis } from './TakeAnalysis'

/** What a song's report is worked out from. */
export interface ReportInput {
  readonly song: AnalysisSong
  /** Whose hands are whose was detected or set by the player, not taken from the file's channels. */
  readonly handsKnown: boolean
  readonly takes: readonly PassageTake[]
  readonly analyses: readonly TakeAnalysis[]
  readonly rules: AnalysisRules
  /** The "New session after" setting. */
  readonly gapMs: number
  /** The attack spread a tempo holds within (Settings → MIDI → Advanced). */
  readonly holdLimitMs: number
  /** The passage opened, by its key; null for the song's list alone. */
  readonly passage: string | null
  /** What its page shows; what it opens on, if left out. */
  readonly filter?: PassageFilter
}
