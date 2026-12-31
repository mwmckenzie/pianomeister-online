import type { TakeAnchor } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'

/** Where the song was `ms` after the take's start, going on from this anchor. */
export function songSecAt(anchor: TakeAnchor, ms: number): number {
  return anchor.songSec + ((ms - anchor.at / TAKE_UNITS_PER_MS) / 1000) * anchor.rate
}
