import type { Hand } from '../hands/Hand'

/** A written note of a passage, placed in beats from its start. */
export interface ReportNote {
  /** Its index in the song. */
  readonly index: number
  readonly midi: number
  readonly hand: Hand
  readonly bar: number
  readonly x: number
  readonly length: number
  /** On the bar's first beat. */
  readonly barStart: boolean
  /** How far from its end a release counts as in time, at the last session's tempo. */
  readonly bandMs: number
}
