/**
 * The planner's raw weights (milestone 11.5), tuned by the review sheet, not exposed as
 * settings. The balance slider scales comfort against movement around these.
 */
export const ROLLING_COSTS = {
  /** Per beat held, per semitone above the comfortable span, squared. */
  comfort: 1,
  /** Per semitone of width change while the hand stays (a reshape). */
  shape: 1,
  /** Each move. */
  moveFixed: 4,
  /** Per semitone the window's centre moves. */
  movePerSemitone: 0.25,
  /** A move's cost with the hand fully free (its notes released)… */
  freeFactor: 0.5,
  /** …and under legato (no free time). */
  legatoFactor: 2,
  /** Free time, in beats, from which a move is fully discounted. */
  freeFullBeats: 0.5,
  /** Per semitone between the window's centre and what it plays (and plays next). */
  fit: 0.05,
  /** Per semitone of width per group: of two equal windows, the narrower. */
  width: 0.05,
  /** How much the balance slider can scale comfort or movement each way (×4 at its ends). */
  balanceRange: 4,
} as const
