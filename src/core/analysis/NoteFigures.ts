import type { Figure } from './Figure'
import type { ReleaseCounts } from './ReleaseCounts'

/** Every measure of one written note over some loops. Null: too few presses to measure. */
export interface NoteFigures {
  /** Its index in the song. */
  readonly note: number
  /** How many of the loops had it, and in how many it was played. */
  readonly loops: number
  readonly played: number
  readonly attack: Figure | null
  readonly release: Figure | null
  readonly releases: ReleaseCounts
  readonly loudness: Figure | null
  /** The tempo from its beat to the next one, in percent. */
  readonly tempo: Figure | null
  /** On the left hand's notes where both hands play: ms it lands after the right. */
  readonly together: Figure | null
  /** In a chord: ms after the chord's first note. */
  readonly inChord: Figure | null
}
