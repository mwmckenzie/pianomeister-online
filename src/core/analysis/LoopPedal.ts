/** The player's pedal during one time through a loop. */
export interface LoopPedal {
  /** Where it came up, in song seconds. */
  readonly ups: readonly number[]
  /** How long it stayed up each time, ms; null where it didn't go down again. */
  readonly upMs: readonly (number | null)[]
  /** The share of the time it was down, 0 to 1. */
  readonly downShare: number
  /** How many notes already let go were still sounding under it, on average. */
  readonly sounding: number
}
