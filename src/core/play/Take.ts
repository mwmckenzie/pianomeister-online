import type { LoopRange } from '../transport/LoopRange'
import type { ClockAnchor } from './ClockAnchor'
import type { YouPlay } from './YouPlay'

/** A clock anchor in a take: its time in 0.1 ms since the take's start, as the notes' are. */
export interface TakeAnchor extends Omit<ClockAnchor, 'clock'> {
  readonly at: number
}

/**
 * What the player played during one playback stretch (milestone 17): the raw input and what it was
 * played to, nothing computed from it. Its id is the play record's. The source of truth for the
 * Practice analysis page: matches, offsets and song times are worked out from it (matchTake).
 */
export interface Take {
  readonly id: string
  readonly profileId: string
  readonly songId: string
  /** What the setup matched, as the play record has it. */
  readonly bookmarkId: string | null
  /** Epoch ms. */
  readonly startedAt: number
  readonly youPlay: YouPlay
  readonly tempoPercent: number
  readonly loop: LoopRange | null
  /** Every note's hand in the song as played (packHands): the player may change them later. */
  readonly hands: Uint8Array
  /** The calibrated delay of this keyboard, ms. The notes' times still have it in them. */
  readonly inputOffsetMs: number
  /** The first is where the stretch started. */
  readonly anchors: readonly TakeAnchor[]
  /** The take's end, in 0.1 ms since its start. */
  readonly end: number
  readonly noteCount: number
  /** packTakeInput: times are when the player heard what they played to, in 0.1 ms. */
  readonly input: Uint8Array
}
