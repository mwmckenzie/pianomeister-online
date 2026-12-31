import type { Hand } from '../hands/Hand'

/** How loud a passage's bars were, in velocity (1 to 127): each hand by itself. */
export interface LoudnessBars {
  /**
   * What is told apart: each hand that plays, or the one practised. A single null where the song's
   * hands aren't known: then both are one.
   */
  readonly parts: readonly (Hand | null)[]
  /** Each part's bars over all the loops: the middle press, and the middle half from low to high. */
  readonly typical: readonly {
    readonly part: Hand | null
    readonly bar: number
    readonly low: number
    readonly middle: number
    readonly high: number
  }[]
  /** Each of the last loops, part by part: its middle press in each bar it was played in. */
  readonly loops: readonly {
    readonly part: Hand | null
    /** Of the last session. */
    readonly recent: boolean
    readonly bars: readonly { readonly bar: number; readonly middle: number }[]
  }[]
}
