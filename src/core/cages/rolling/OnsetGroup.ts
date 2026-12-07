import type { PlannerNote } from './PlannerNote'

/**
 * Notes of one hand starting together (within 30 ms, as in the split): the planner's step
 * (milestone 11.5).
 */
export interface OnsetGroup {
  /** The first onset's tick. */
  readonly tick: number
  /** The keys sounding at the group: its onsets and the notes still held (clamped to 88 keys). */
  readonly low: number
  readonly high: number
  readonly onsets: readonly PlannerNote[]
  readonly held: readonly PlannerNote[]
  /** Beats the shape is held: to the next group, or until its notes end (rests aren't held). */
  readonly holdBeats: number
  /** Beats the hand was free before the onset: 0 when a note is held across it. */
  readonly freeBeats: number
}
