import type { AnalysisRules } from '@/core/analysis/AnalysisRules'
import type { PassageFilter } from '@/core/analysis/PassageFilter'
import type { PassageTake } from '@/core/analysis/PassageTake'
import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'
import type { Song } from '@/core/song/Song'
import type { MeterOverride } from '@/core/timing/MeterOverride'

/** A song's analysed takes, for the analysis page's figures. */
export interface ReportRequest {
  readonly song: Song
  /** A letter per note of the song (R, L, -), as they are now. */
  readonly hands: string
  /** They were detected or set by the player, not taken from the file's channels. */
  readonly handsKnown: boolean
  readonly override: MeterOverride | null
  /** Without their input: the analyses have all that's needed of it. */
  readonly takes: readonly PassageTake[]
  readonly analyses: readonly TakeAnalysis[]
  readonly rules: AnalysisRules
  readonly gapMs: number
  readonly holdLimitMs: number
  readonly passage: string | null
  readonly filter: PassageFilter
}
