/** Where a time through suddenly moved against the song: a pause, or a jump ahead. */
export interface Jump {
  readonly bar: number
  /** The song's time of the first moment after it, seconds. */
  readonly sec: number
  /** Positive: a pause, everything after it later by this much. Negative: a jump ahead. */
  readonly ms: number
}
