import type { AnalysisSong } from './AnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'
import { loopOnsets } from './loopOnsets'

/** The player's tempo from one beat to the next, in percent of the song's at the tempo set. */
export interface LocalTempo {
  /** The bar and the moment it starts from, in song seconds. */
  readonly bar: number
  readonly fromSec: number
  readonly toSec: number
  readonly percent: number
}

/** Beats further apart than this, with nothing played between, say little about the tempo. */
const MAX_BEATS = 2.01

/** Beat by beat through a loop: 100 is the song's tempo, its written changes included. */
export function localTempos(loop: LoopAnalysis, song: AnalysisSong): readonly LocalTempo[] {
  const beats = loopOnsets(loop, song).filter((o) => o.onBeat)
  const perSec = 100_000 / loop.tempoPercent
  return beats.slice(1).flatMap((to, i) => {
    const from = beats[i] as (typeof beats)[number]
    if (to.sec - from.sec > MAX_BEATS * from.beatSec) return []
    const written = (to.sec - from.sec) * perSec
    const played = written + to.offsetMs - from.offsetMs
    // Both at once: no tempo to speak of.
    if (played <= 0) return []
    const percent = (100 * written) / played
    return [{ bar: from.bar, fromSec: from.sec, toSec: to.sec, percent }]
  })
}
