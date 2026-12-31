import type { TakeLoop } from '../play/TakeLoop'
import type { LoopAnalysis } from './LoopAnalysis'

/** What is worked out of a take, and stored beside it as a cache. */
export interface TakeAnalysis {
  readonly takeId: string
  /** What each time through can be used for. */
  readonly times: readonly TakeLoop[]
  /** Those that are measured. */
  readonly loops: readonly LoopAnalysis[]
}
