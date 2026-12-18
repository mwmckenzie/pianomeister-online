import type { HandNote } from '../hands/HandNote'
import type { BarMap } from '../timing/BarMap'
import type { TempoMap } from '../timing/TempoMap'
import { unitsPerMeterBeat } from '../timing/unitsPerMeterBeat'
import type { SongKey } from './SongKey'

/** A song's notes for matching, in their order. */
export function songKeys(
  notes: readonly Pick<HandNote, 'midi' | 'hand' | 'startTick'>[],
  barMap: BarMap,
  tempoMap: TempoMap,
): SongKey[] {
  return notes.map(({ midi, hand, startTick }) => {
    const { bar } = barMap.tickToPosition(startTick)
    const beatTicks = barMap.ticksPerBeat(bar) * unitsPerMeterBeat(barMap.timeSignature(bar))
    return {
      midi,
      hand,
      startSec: tempoMap.tickToSeconds(startTick),
      beatSec: (tempoMap.secondsPerQuarterAt(startTick) * beatTicks) / tempoMap.ppq,
    }
  })
}
