/** One control's timings over a `controls` cell (milestone 11 Phase 4). */
export interface ControlSummary {
  readonly action: string
  readonly count: number
  /** The call's wall time, ms. */
  readonly callMedianMs: number
  readonly callWorstMs: number
  /** Sound queued before the call that was still queued after it, over all its uses. */
  readonly stale: number
  /** From the call to the first new note, ms (audio time); null if no use queued one. */
  readonly firstNoteMedianMs: number | null
  readonly firstNoteWorstMs: number | null
}
