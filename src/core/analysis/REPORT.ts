/** How much of the practice the passage page draws and compares. */
export const REPORT = {
  /** Loops through a bar whose presses are drawn: more run together. */
  dotLoops: 40,
  /** The stretch "this month" and "the one before" each cover, and the tempo it holds at. */
  periodMs: 30 * 86_400_000,
  /** The tempo it held at, over time: how many weeks back, each over this many weeks. */
  holdWeeks: 10,
  holdSpanWeeks: 3,
  weekMs: 7 * 86_400_000,
} as const
