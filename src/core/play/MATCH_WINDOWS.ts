/**
 * How far a press may be from a song note, in ms of real time (milestone 17). Provisional: the
 * Practice analysis milestone decides the final ones, from the raw takes.
 */
export const MATCH_WINDOWS = {
  /** Together with the note. */
  near: 80,
  /** Still that note, early or late; beyond it they have nothing to do with each other. */
  outer: 200,
} as const
