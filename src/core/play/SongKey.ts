import type { Hand } from '../hands/Hand'

/** A song note as matching needs it, in song seconds at 100% tempo. */
export interface SongKey {
  readonly midi: number
  readonly startSec: number
  readonly hand: Hand
  /** The meter's beat there. */
  readonly beatSec: number
}
