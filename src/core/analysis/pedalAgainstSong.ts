import type { AnalysisSong } from './AnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'

/** A pedal change further than this from a written one isn't that one, in beats of the meter. */
const NEAR_BEATS = 1

/**
 * For each of the file's pedal changes in the loop, how late the player's nearest one was, ms.
 * Written changes without one near aren't in it, nor are the player's others.
 */
export function pedalAgainstSong(loop: LoopAnalysis, song: AnalysisSong): readonly number[] {
  const { barMap, tempoMap, pedalUps } = song
  const start = tempoMap.tickToSeconds(barMap.barStartTick(loop.startBar))
  const end = tempoMap.tickToSeconds(barMap.barEndTick(loop.endBar))
  const beatSec = song.notes[loop.notes[0] ?? 0]?.beatSec ?? 0
  return pedalUps.flatMap((written) => {
    if (written < start || written >= end) return []
    const late = loop.pedal.ups
      .map((up) => up - written)
      .reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), Infinity)
    return Math.abs(late) > NEAR_BEATS * beatSec ? [] : [(late * 100_000) / loop.tempoPercent]
  })
}
