/**
 * The planner's raw weights (milestone 11.5), tuned by the review sheet, not exposed as
 * settings. The balance slider scales comfort against movement around these.
 *
 * Review round 2 (leaning towards stretching): a brief stretch to the maximum (about a beat,
 * reshaping out and back) costs clearly less than one move, so two small moves never beat one
 * reach; a stretch held for bars still loses to a move.
 */
export const ROLLING_COSTS = {
  /** Per beat held, per semitone above the comfortable span, squared. */
  comfort: 0.25,
  /** Per semitone the cage reaches beyond the hand's position, per beat held. */
  reach: 0.5,
  /** Per semitone of width change while the hand stays (a reshape). */
  shape: 0.4,
  /** Each move. */
  moveFixed: 20,
  /** Per semitone the window's centre moves. */
  movePerSemitone: 0.5,
  /** A move's cost with the hand fully free (its notes released)… */
  freeFactor: 0.5,
  /** …and under legato (no free time). */
  legatoFactor: 1.2,
  /** Free time, in beats, from which a move is fully discounted. */
  freeFullBeats: 0.5,
  /**
   * A glide step (a run, a scale): per semitone its centre moves, per beat since the previous
   * onset (a fast run glides cheaply; quarter notes cost more than a move); no fixed cost.
   */
  glidePerSemitone: 3,
  /** Per semitone between the window's centre and what it plays (and plays next). */
  fit: 0.05,
  /** Per semitone of width per group: of two equal windows, the narrower. */
  width: 0.01,
  /** How much the balance slider can scale comfort or movement each way (×4 at its ends). */
  balanceRange: 4,
} as const
