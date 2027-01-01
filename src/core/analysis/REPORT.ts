/** How much of the practice the passage page draws and compares. */
export const REPORT = {
  /** The comparison's loops through a bar that are drawn: more run together. */
  dotLoops: 40,
  /** The tempo it held at, over time: each week's over this many weeks up to it. */
  holdSpanWeeks: 3,
  weekMs: 7 * 86_400_000,
} as const
