import type { Hand } from '../hands/Hand'

/** How loud a passage's bars were, in velocity (1 to 127): each hand by itself. */
export interface LoudnessBars {
  /** What is told apart (loudnessParts). */
  readonly parts: readonly (Hand | null)[]
  /** Each part's bars in the primary session: the middle press, and the middle half around it. */
  readonly typical: readonly {
    readonly part: Hand | null
    readonly bar: number
    readonly low: number
    readonly middle: number
    readonly high: number
  }[]
  /** The comparison's middle press in each bar. */
  readonly before: readonly {
    readonly part: Hand | null
    readonly bar: number
    readonly middle: number
  }[]
  /** Each loop drawn, part by part: its middle press in each bar it was played in. */
  readonly loops: readonly {
    readonly part: Hand | null
    /** Of the primary session, not the comparison. */
    readonly primary: boolean
    readonly bars: readonly { readonly bar: number; readonly middle: number }[]
  }[]
}
