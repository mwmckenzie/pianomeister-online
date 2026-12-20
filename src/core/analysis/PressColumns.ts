/**
 * Presses of the passage's notes from the last loops through each bar, as columns: one entry a
 * press. What the dots are drawn from.
 */
export interface PressColumns {
  readonly note: readonly number[]
  readonly attack: readonly number[]
  readonly release: readonly (number | null)[]
  /** Where the release fell: 0 in time, 1 early, 2 early with the pedal holding it, 3 held over. */
  readonly releaseKind: readonly (0 | 1 | 2 | 3 | null)[]
  readonly velocity: readonly number[]
  /** 1 for a press from the last session. */
  readonly recent: readonly (0 | 1)[]
}
