/**
 * Where the song was at one moment of the audio clock, and how fast it went from there:
 * songSec + (clock − this.clock) · rate. A stretch of play is a list of these, so every input note's
 * song time and loop pass can be worked out from it later.
 */
export interface ClockAnchor {
  /** Audio clock, seconds. */
  readonly clock: number
  readonly songSec: number
  readonly rate: number
  /** What happened here: a wrap starts the next loop pass. */
  readonly reason: 'start' | 'wrap' | 'seek' | 'tempo'
  /** The song time a count-in under way here ends at; null without one. */
  readonly countInEnd: number | null
}
