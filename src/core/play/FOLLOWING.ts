/** How a player who pulls ahead or falls behind is followed (milestone 18, round 6). */
export const FOLLOWING = {
  /** The step the offset moves in, ms. */
  stepMs: 25,
  /** How close to the followed offset a press must be to speak for it, ms. */
  nearMs: 110,
  /** Never further from the song than this, ms… */
  maxMs: 5000,
  /** …nor than this share of the time through: a short loop must not be taken for the next one. */
  maxShare: 0.4,
  /** What moving the offset costs, in notes a second: a stumble is followed, a stray note isn't. */
  moveCost: 4.8,
  /** What starting off the song's time costs, in notes a second. */
  startCost: 0.5,
  /** Lined up only if at least this share of what was played (or of what was written) matches… */
  fit: 0.5,
  /**
   * …at least this many times what the song's own notes in a wrong order match, unless enough to
   * measure matched and the order of the pitches agrees…
   */
  overChance: 2,
  /** …and at least this many notes, or all there are. */
  minNotes: 4,
  /** Astray if, by the order of the pitches, a press belongs to a note this many beats away… */
  astrayBeats: 2,
  /** …for more than this share of the presses. */
  astrayShare: 0.2,
} as const
