import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'

/**
 * A take's analysis as stored (milestone 18): a cache, worked out again whenever its key isn't the
 * one expected (analysisKey). Never in a backup, and it goes with its take.
 */
export interface StoredAnalysis extends TakeAnalysis {
  readonly profileId: string
  readonly songId: string
  readonly key: string
}
