import type { Hand } from '../hands/Hand'
import type { Figure } from './Figure'
import type { ReleaseCounts } from './ReleaseCounts'

/** Every measure of one bar over some loops: of all its presses together. */
export interface BarFigures {
  readonly bar: number
  /** One hand, or null for all that was practised. */
  readonly hand: Hand | null
  /** Played often enough, and enough of it: without that, no figure is worth showing. */
  readonly enough: boolean
  /** The share of its written notes that weren't played, 0 to 1. */
  readonly notPlayed: number
  /** Presses that fit no note, per loop. Of no one hand: 0 for each. */
  readonly extra: number
  readonly attack: Figure | null
  readonly release: Figure | null
  readonly releases: ReleaseCounts
  readonly loudness: Figure | null
  readonly chords: Figure | null
  /** Of no one hand: null for each. */
  readonly tempo: Figure | null
  readonly together: Figure | null
  /** In how many of the loops the pedal came up in it. */
  readonly pedalChanged: number
}
