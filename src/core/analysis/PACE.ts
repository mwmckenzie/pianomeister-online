/** What an attack spread comes mostly from (causeOfSpread). */
export const PACE = {
  /** A press is compared with the notes this many beats before and after it. */
  nearBeats: 2,
  /** With fewer moments than this around it, there's nothing to compare it with. */
  nearMoments: 2,
  /** At least this share of a loop's presses must have something to compare with. */
  minShare: 0.5,
  /** Pace, or jumps, are most of a spread from this share of it on. */
  mostShare: 0.5,
  /** More jumps than this in one time through aren't looked for. */
  mostJumps: 8,
} as const
