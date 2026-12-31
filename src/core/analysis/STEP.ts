/** What a change of the player's offset is called, in the time-through lines and the headline alike. */
export const STEP = {
  /** Less than this isn't worth telling, ms. */
  movedMs: 500,
  /** A change this early in the time through is the start settling. */
  settlingShare: 0.25,
} as const
