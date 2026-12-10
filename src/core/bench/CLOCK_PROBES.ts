/**
 * The `clock` suite's bench-only conditions (milestone 11 Phase 4, step 1), each taking one
 * suspect away from the audio clock: the sampler's voices, the drawing, or a free main thread.
 */
export const CLOCK_PROBES = {
  /** The same notes handed over, none started in the sampler. */
  noVoices: 'no voices',
  /** The playfield frozen: nothing drawn while the song plays. */
  noFrames: 'no frames',
  /** A busy main thread: BLOCK_MS of work every BLOCK_EVERY_MS. */
  blocked: 'main thread blocked',
} as const

export const BLOCK_MS = 200
export const BLOCK_EVERY_MS = 2000

/** Seconds per `clock` cell: long enough for the clock's steps to show. */
export const CLOCK_CELL_SEC = 10
