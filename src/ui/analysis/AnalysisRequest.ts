import type { AnalysisOptions } from '@/core/analysis/analyseTake'
import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'
import type { Take } from '@/core/play/Take'
import type { Song } from '@/core/song/Song'
import type { MeterOverride } from '@/core/timing/MeterOverride'

/** Takes of one song to analyse. */
export interface AnalysisRequest {
  readonly song: Song
  /** A letter per note of the song (R, L, -), as they are now. */
  readonly hands: string
  readonly override: MeterOverride | null
  readonly takes: readonly Take[]
  readonly options: AnalysisOptions
}

export type AnalysisReply =
  | { readonly id: number; readonly result: readonly TakeAnalysis[] }
  | { readonly id: number; readonly error: string }
