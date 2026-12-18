import { songSecAt } from './songSecAt'
import type { TakeAnchor } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'

/** Anchors' times are rounded to 0.1 ms. */
const ROUNDING_SEC = 0.0002

/** Whether a new time through starts here: at a wrap, and where the song went back. */
export function startsPass(anchor: TakeAnchor, before: TakeAnchor | undefined): boolean {
  if (before === undefined || anchor.reason === 'start') return false
  if (anchor.reason === 'wrap') return true
  if (anchor.reason !== 'seek') return false
  return anchor.songSec < songSecAt(before, anchor.at / TAKE_UNITS_PER_MS) - ROUNDING_SEC
}
