import type { CageOverlap } from './CageOverlap'
import type { HandMove } from './HandMove'
import type { HandPosition } from './HandPosition'
import type { HandRest } from './HandRest'

/** A song's rolling hand cages (milestone 11.5): both hands, in time order per hand. */
export interface RollingCages {
  readonly positions: readonly HandPosition[]
  readonly moves: readonly HandMove[]
  readonly overlaps: readonly CageOverlap[]
  readonly rests: readonly HandRest[]
}
