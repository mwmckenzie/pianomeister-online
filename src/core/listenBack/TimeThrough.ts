/** Names a time through of a take, as the analysis lists them (TakeLoop). */
export interface TimeThrough {
  readonly takeId: string
  /** Which time through it was, as matchTake counts them. */
  readonly pass: number
  /** The first bar of the loop, or of the phrase without one. */
  readonly startBar: number
}
