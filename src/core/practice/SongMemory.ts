import type { LoopRange } from '../transport/LoopRange'

/**
 * What the right column's toggles bring back for one song (milestone 11 Phase 1d fix): the last
 * practice tempo other than 100%, and the last loop range that was on.
 */
export interface SongMemory {
  readonly tempo?: number
  readonly loop?: LoopRange
}
