import type { HandOf } from '../hands/HandOf'
import type { Song } from '../song/Song'
import type { LoopRange } from '../transport/LoopRange'

/** A time through as a song of its own: what the player pressed, and nothing of the song. */
export interface ListenBack {
  readonly song: Song
  readonly handOf: HandOf
  /** The song's own bar numbers, as far as it was played. */
  readonly bars: LoopRange
  /** When it was played (epoch ms) and how fast, as the analysis page lists it. */
  readonly at: number
  readonly tempoPercent: number
}
