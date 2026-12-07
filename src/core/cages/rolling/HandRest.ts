import type { Hand } from '../../hands/Hand'

/**
 * A stretch of a position where the hand plays nothing for a whole bar (milestone 11.5): drawn
 * at the "Carried bars" strength, as By bar draws a rest bar.
 */
export interface HandRest {
  readonly hand: Hand
  readonly start: number
  readonly end: number
}
