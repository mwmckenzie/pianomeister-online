import type { Passage } from './Passage'

/** A passage in a song's list. */
export interface PassageSummary {
  readonly key: string
  readonly passage: Passage
  readonly phrases: boolean
  /** The bookmark the last take matched, for its name. */
  readonly bookmarkId: string | null
  /** Epoch ms. */
  readonly lastAt: number
  /** Times through that were measured. */
  readonly kept: number
  /** All of them. */
  readonly loops: number
  /** The last session's. */
  readonly tempoPercent: number
  /** The last session with enough loops: its middle loop's. */
  readonly attackSpread: number | null
  /** Each session's with enough loops, oldest first: for a line, from three on. */
  readonly spreads: readonly number[]
}
