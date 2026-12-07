import type { Hand } from '../../hands/Hand'

/**
 * Where one hand sits over a span of the song (milestone 11.5, rolling cages): the keys `lo` to
 * `hi` (inclusive, at least the minimum width apart) from tick `start` to `end`. `stretched`: a
 * chord wider than the maximum stretch, held at exactly its span.
 */
export interface HandPosition {
  readonly hand: Hand
  readonly lo: number
  readonly hi: number
  readonly start: number
  readonly end: number
  readonly stretched: boolean
}
