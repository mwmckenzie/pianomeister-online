/** How much playing a figure needs; with less, the app says there isn't enough to measure. */
export const ENOUGH = {
  /** Presses of one note. */
  notePresses: 3,
  /** Loops, for a bar, a session or a period. */
  loops: 3,
  /** Share of a bar's notes that must be played for a loop to count for that bar. */
  barShare: 0.5,
  /** Moments with a note, for a tempo… */
  onsets: 3,
  /** …and the beats from the first to the last: a few quick notes say nothing about it. */
  tempoBeats: 2,
} as const
