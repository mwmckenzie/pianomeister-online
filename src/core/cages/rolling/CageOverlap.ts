/** Keys both hands' positions cover at once, because the notes cross or share keys (11.5). */
export interface CageOverlap {
  readonly lo: number
  readonly hi: number
  readonly start: number
  readonly end: number
}
