import type { AnalysisSong } from './AnalysisSong'
import { figureOf } from './figureOf'
import type { LoopAnalysis } from './LoopAnalysis'
import { loopOnsets } from './loopOnsets'
import { PACE } from './PACE'
import { quantile } from './quantile'

/**
 * How uneven a loop's presses are beside the notes around them, ms either side: running ahead,
 * falling behind, hurrying and waiting move those notes too, so they don't count. Null with too few.
 */
export function besideNeighbours(loop: LoopAnalysis, song: AnalysisSong): number | null {
  const onsets = loopOnsets(loop, song)
  const beside = new Map<number, number>()
  onsets.forEach((own, at) => {
    const near: number[] = []
    const reach = PACE.nearBeats * own.beatSec * 1.001
    for (const step of [-1, 1]) {
      for (let i = at + step; ; i += step) {
        const other = onsets[i]
        if (other === undefined || Math.abs(other.sec - own.sec) > reach) break
        near.push(other.offsetMs)
      }
    }
    if (near.length >= PACE.nearMoments) beside.set(own.sec, quantile(near, 0.5))
  })
  const rest = loop.notes.flatMap((index, i) => {
    const middle = beside.get(song.notes[index]?.startSec ?? NaN)
    return middle === undefined ? [] : [(loop.attack[i] as number) - middle]
  })
  if (rest.length < PACE.minShare * loop.notes.length) return null
  return figureOf(rest)?.spread ?? null
}
