import type { PractisedHands } from '../play/PractisedHands'
import type { SilentHands } from '../play/SilentHands'
import type { PracticeConfig } from '../practice/PracticeConfig'

/**
 * The setup in effect during a stretch of play (brief decision 70): tempo %, loop (null = the
 * whole song), hand modes, pre-roll beats and mode, metronome mode. Kept with each play record so
 * the stats page can group plays by setup (roadmap 7.7).
 */
export interface PlaySetup extends PracticeConfig {
  /**
   * The hands practised with the MIDI keyboard connected (milestone 18); missing without one. No
   * bookmark has it, nor `silenced`.
   */
  readonly practising?: PractisedHands
  /** The song left them silent. */
  readonly silenced?: boolean
  /** Milestone 17 only: the hands left silent for the player. No longer written. */
  readonly youPlay?: SilentHands
}
