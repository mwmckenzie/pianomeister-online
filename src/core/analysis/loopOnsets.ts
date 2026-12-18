import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'

/** A moment of the song with notes played, and how late it came: the mean of its notes. */
export interface Onset {
  readonly sec: number
  readonly onBeat: boolean
  readonly bar: number
  readonly beatSec: number
  readonly offsetMs: number
}

/** A loop's moments with a note played, in order. */
export function loopOnsets(loop: LoopAnalysis, song: AnalysisSong): readonly Onset[] {
  const out: { onset: Onset; count: number }[] = []
  loop.notes.forEach((index, i) => {
    const { startSec: sec, onBeat, bar, beatSec } = song.notes[index] as AnalysisNote
    const attack = loop.attack[i] as number
    const last = out[out.length - 1]
    if (last === undefined || last.onset.sec !== sec) {
      out.push({ onset: { sec, onBeat, bar, beatSec, offsetMs: attack }, count: 1 })
      return
    }
    last.count++
    const offsetMs = last.onset.offsetMs + (attack - last.onset.offsetMs) / last.count
    last.onset = { ...last.onset, offsetMs }
  })
  return out.map((o) => o.onset)
}
