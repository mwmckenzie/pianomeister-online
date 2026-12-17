import type { PractisedHands } from '../play/PractisedHands'
import type { LoopRange } from '../transport/LoopRange'

/**
 * What is practised (milestone 18): a song, an exact bar range or all of it, and the hands. The one
 * definition Home, Stats and the analysis use. Everything else is left out on purpose: tempo is
 * measured, and the metronome, pre-roll, look, silencing and bookmark don't make it another passage.
 */
export interface Passage {
  readonly songId: string
  /** Null: the full song. */
  readonly loop: LoopRange | null
  readonly hands: PractisedHands
}
