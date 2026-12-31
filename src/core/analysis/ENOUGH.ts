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
  /** A drift needs a longer stretch: over a few beats it's mostly chance. */
  driftBeats: 4,
  /** The start of a time through, in beats… */
  startBeats: 2,
  /** …and its opening, in which a slip counts as a late start, and its end: a quarter, at most this. */
  edgeBeats: 8,
  /** Off the song's time from this many beats on… */
  offBeats: 0.25,
  /** …and never under this, ms. */
  offMs: 100,
  /** A start is settled within this share of the time through… */
  settleShare: 0.5,
  /** …where a bend takes away at least this share of what a straight line misses. */
  bendGain: 1 / 3,
  /** Within this much of the song's tempo, in percent, it's kept. */
  steadyPercent: 1,
  /** A drift over this, in percent, must agree with the tempo from note to note… */
  highDrift: 10,
  /** …to within this share of the larger of the two. */
  driftApart: 0.25,
} as const
