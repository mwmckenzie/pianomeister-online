/**
 * Many values as one: the middle one, and how far the middle half of them reaches either side.
 * Single wild notes move neither.
 */
export interface Figure {
  readonly middle: number
  /** Half the distance between the quartiles: "±35 ms" holds half of the presses. */
  readonly spread: number
  readonly count: number
}
