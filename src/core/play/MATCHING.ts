/** How presses are matched with the song's notes and what is kept of them (milestone 18). */
export const MATCHING = {
  /** The window either side of a note, as a share of the meter's beat. */
  windowBeats: 0.25,
  /** Never narrower than this, in ms of real time. */
  minWindowMs: 100,
  /** Without a loop, the song is judged in phrases of this many bars. */
  phraseBars: 4,
  /**
   * Input is kept this many windows beyond a kept loop: presses just outside can decide which press
   * a note inside it gets.
   */
  marginWindows: 3,
} as const
