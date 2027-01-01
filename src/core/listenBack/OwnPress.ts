import type { Hand } from '../hands/Hand'

/** A press of a time through, by its place in the take's input. */
export interface OwnPress {
  readonly index: number
  readonly hand: Hand
}
