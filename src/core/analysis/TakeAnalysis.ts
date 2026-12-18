import type { LoopAnalysis } from './LoopAnalysis'

/** What is worked out of a take, and stored: its kept loops. */
export interface TakeAnalysis {
  readonly takeId: string
  readonly loops: readonly LoopAnalysis[]
}
