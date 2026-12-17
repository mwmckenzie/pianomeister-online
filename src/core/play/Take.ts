import type { LoopRange } from '../transport/LoopRange'
import type { ClockAnchor } from './ClockAnchor'
import type { PractisedHands } from './PractisedHands'
import type { SilentHands } from './SilentHands'
import type { TakeLoop } from './TakeLoop'

/** A clock anchor in a take: its time in 0.1 ms since the take's start, as the notes' are. */
export interface TakeAnchor extends Omit<ClockAnchor, 'clock'> {
  readonly at: number
}

/**
 * What the player played during one playback stretch (milestone 17): the raw input and what it was
 * played to. Its id is the play record's. The source of truth for the Practice analysis page:
 * matches, offsets and song times are worked out from it (matchTake). From milestone 18 it holds
 * only the times through its loop in which enough was played (judgeTake).
 */
export interface Take {
  readonly id: string
  readonly profileId: string
  readonly songId: string
  /** What the setup matched, as the play record has it. */
  readonly bookmarkId: string | null
  /** Epoch ms. */
  readonly startedAt: number
  /** Missing on takes from milestone 17. */
  readonly practising?: PractisedHands
  /** Milestone 17 only: the hands left silent for the player. */
  readonly youPlay?: SilentHands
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
  /** Missing on takes from milestone 17, which the analysis leaves out. */
  readonly loops?: readonly TakeLoop[]
  /** Recorded with the developer switch: the input of every loop is here, kept or not. */
  readonly everyLoop?: true
  /** packTakeInput: times are when the player heard what they played to, in 0.1 ms. */
  readonly input: Uint8Array
}
