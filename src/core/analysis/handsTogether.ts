import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'
import { quantile } from './quantile'

/** A moment the song writes for both hands, with both played. */
export interface Together {
  readonly sec: number
  readonly bar: number
  /** How long after the right hand the left one landed, ms: negative is before it. */
  readonly leftAfterMs: number
}

/** Where the hands play together. Practising one hand there is nothing: the other isn't measured. */
export function handsTogether(loop: LoopAnalysis, song: AnalysisSong): readonly Together[] {
  const moments = new Map<
    number,
    { readonly bar: number; readonly left: number[]; readonly right: number[] }
  >()
  loop.notes.forEach((index, i) => {
    const { startSec, bar, hand } = song.notes[index] as AnalysisNote
    const moment = moments.get(startSec) ?? { bar, left: [], right: [] }
    moment[hand].push(loop.attack[i] as number)
    moments.set(startSec, moment)
  })
  return [...moments].flatMap(([sec, { bar, left, right }]) =>
    left.length === 0 || right.length === 0
      ? []
      : [{ sec, bar, leftAfterMs: quantile(left, 0.5) - quantile(right, 0.5) }],
  )
}
