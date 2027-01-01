import type { TimeThrough } from '../listenBack/TimeThrough'
import type { TakeLoop } from '../play/TakeLoop'
import type { LoopAnalysis } from './LoopAnalysis'

/** One time through in a session. */
export interface SessionLoop extends TimeThrough {
  /** Epoch ms. */
  readonly at: number
  readonly tempoPercent: number
  readonly result: TakeLoop['result']
  /** Null if it isn't measured. */
  readonly loop: LoopAnalysis | null
}

/** A passage's practice in one session (brief decision 5's gap), oldest first. */
export interface PassageSession {
  readonly at: number
  readonly end: number
  readonly loops: readonly SessionLoop[]
}
