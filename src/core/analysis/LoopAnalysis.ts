import type { LoopRange } from '../transport/LoopRange'
import type { LoopPedal } from './LoopPedal'

/**
 * One measured time through a loop (or a phrase), matched with the song: the raw offsets, which are
 * stored, so every limit can change without working them out again. Columns, one entry a note played.
 */
export interface LoopAnalysis extends LoopRange {
  readonly pass: number
  /** Epoch ms. */
  readonly startedAt: number
  readonly tempoPercent: number
  /** Indexes into the song's notes, in order of time. */
  readonly notes: readonly number[]
  /** The press against the song at the tempo played, ms: positive is late. */
  readonly attack: readonly number[]
  /** The release against the note's written end, ms: positive is held over; null if never let go. */
  readonly release: readonly (number | null)[]
  /** 1 where the pedal was down at the release. */
  readonly pedalled: readonly (0 | 1)[]
  readonly velocity: readonly number[]
  /** The bar of each press that fits no note of either hand. */
  readonly extraBars: readonly number[]
  readonly pedal: LoopPedal
}
