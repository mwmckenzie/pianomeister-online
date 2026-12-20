import { songSecAt } from './songSecAt'
import { startsPass } from './startsPass'
import type { Take } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'
import type { TakeUnit } from './TakeUnit'

/** In 0.1 ms since the take's start, with the input offset taken off. */
export interface UnitSpan {
  readonly from: number
  readonly to: number
}

/** When each time through each unit was, by pass × units + unit. */
export function unitSpans(
  take: Pick<Take, 'anchors' | 'end'>,
  units: readonly TakeUnit[],
): ReadonlyMap<number, UnitSpan> {
  const spans = new Map<number, UnitSpan>()
  let pass = 0
  take.anchors.forEach((anchor, i) => {
    if (startsPass(anchor, take.anchors[i - 1])) pass++
    const end = take.anchors[i + 1]?.at ?? take.end
    const until = songSecAt(anchor, end / TAKE_UNITS_PER_MS)
    const clock = (sec: number) =>
      anchor.at + ((sec - anchor.songSec) / anchor.rate) * 1000 * TAKE_UNITS_PER_MS
    units.forEach((unit, u) => {
      const from = Math.max(anchor.songSec, unit.startSec)
      const to = Math.min(until, unit.endSec)
      if (to <= from) return
      const id = pass * units.length + u
      const before = spans.get(id)
      spans.set(id, { from: before?.from ?? clock(from), to: clock(to) })
    })
  })
  return spans
}
