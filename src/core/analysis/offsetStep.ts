import { largestStep } from './largestStep'
import type { Onset } from './loopOnsets'

/** Where the player's offset changed: from about one distance from the song to another. */
export interface OffsetStep {
  /** The bar it changed in. */
  readonly bar: number
  /** How much of the time through was over by then, 0 to 1. */
  readonly at: number
  /** The middle offset before and after, ms. */
  readonly beforeMs: number
  readonly afterMs: number
  /** Most of it came within a few beats; otherwise the player got there bit by bit. */
  readonly sudden: boolean
}

/** The one step that explains the offsets best; null with fewer than two moments. */
export function offsetStep(onsets: readonly Onset[]): OffsetStep | null {
  return largestStep(onsets)?.step ?? null
}
