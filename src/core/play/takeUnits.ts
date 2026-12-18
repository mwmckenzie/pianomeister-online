import type { BarMap } from '../timing/BarMap'
import type { TempoMap } from '../timing/TempoMap'
import type { LoopRange } from '../transport/LoopRange'
import { MATCHING } from './MATCHING'
import type { TakeUnit } from './TakeUnit'

/**
 * What a take is judged by (milestone 18): its loop, or without one phrases of four bars from bar 1.
 * A pickup belongs to the first phrase; the last may be shorter.
 */
export function takeUnits(
  loop: LoopRange | null,
  barMap: BarMap,
  tempoMap: TempoMap,
): readonly TakeUnit[] {
  const unit = (startBar: number, endBar: number): TakeUnit => ({
    startBar,
    endBar,
    startSec: tempoMap.tickToSeconds(barMap.barStartTick(startBar)),
    endSec: tempoMap.tickToSeconds(barMap.barEndTick(endBar)),
  })
  if (loop !== null) return [unit(loop.startBar, loop.endBar)]
  const out: TakeUnit[] = []
  for (let bar = 1; bar <= barMap.barCount; bar += MATCHING.phraseBars) {
    const end = Math.min(barMap.barCount, bar + MATCHING.phraseBars - 1)
    out.push(unit(bar === 1 ? barMap.firstBar : bar, end))
  }
  return out
}
