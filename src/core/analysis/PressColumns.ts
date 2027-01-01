/**
 * Presses of the passage's notes, as columns: one entry a press, the primary session's last. What
 * the dots are drawn from.
 */
export interface PressColumns {
  readonly note: readonly number[]
  readonly attack: readonly number[]
  readonly release: readonly (number | null)[]
  /** Where the release fell: 0 in time, 1 early, 2 early with the pedal holding it, 3 held over. */
  readonly releaseKind: readonly (0 | 1 | 2 | 3 | null)[]
  readonly velocity: readonly number[]
  /** 1 for a press of the primary session, 0 for one of the comparison. */
  readonly primary: readonly (0 | 1)[]
}
