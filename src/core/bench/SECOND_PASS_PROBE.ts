/**
 * The `samples` suite's probes (milestone 14): the piano's second pass loaded again under the
 * cell, so its frame times can be held against the same cell without it.
 */
export const SECOND_PASS_PROBES = {
  /** Started paused, Play pressed with a batch at the idle limit in flight. */
  afterPlay: 'second pass loading',
  /**
   * The worst case: started while the song plays, so it loads at the playing limit throughout
   * (a song playing from the moment the piano opens). Measured until it's done, or SECOND_PASS_LIMIT_SEC.
   */
  whilePlaying: 'second pass while playing',
} as const

/** Whether a cell reloads the second pass. */
export const reloadsSecondPass = (probe: string | null): boolean =>
  probe === SECOND_PASS_PROBES.afterPlay || probe === SECOND_PASS_PROBES.whilePlaying
