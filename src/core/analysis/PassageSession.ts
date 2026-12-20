import type { LoopAnalysis } from './LoopAnalysis'

/** One time through in a session: kept and analysed, or below the minimum. */
export interface SessionLoop {
  /** Epoch ms. */
  readonly at: number
  readonly tempoPercent: number
  /** Null: below the minimum, only noted. */
  readonly loop: LoopAnalysis | null
}

/** A passage's practice in one session (brief decision 5's gap), oldest first. */
export interface PassageSession {
  readonly at: number
  readonly end: number
  readonly loops: readonly SessionLoop[]
}
