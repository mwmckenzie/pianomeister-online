import type { Hand } from '../../hands/Hand'

/**
 * A stretch of a position where the hand plays nothing for a beat or more (milestone 11.5):
 * drawn at the "Carried bars" strength. A rest longer than a bar ends the cage after one bar
 * (review round 2); a resting hand never counts as an overlap.
 */
export interface HandRest {
  readonly hand: Hand
  readonly start: number
  readonly end: number
}
