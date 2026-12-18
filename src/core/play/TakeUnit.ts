import type { LoopRange } from '../transport/LoopRange'

/** Bars judged as one: the loop, or a phrase of the song. Times in song seconds at 100%. */
export interface TakeUnit extends LoopRange {
  readonly startSec: number
  readonly endSec: number
}
