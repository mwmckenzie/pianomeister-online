import type { Hand } from '../hands/Hand'
import type { PractisedHands } from '../play/PractisedHands'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { BarFigures } from './BarFigures'
import type { LoopAnalysis } from './LoopAnalysis'
import type { LoudnessBars } from './LoudnessBars'
import { quantile } from './quantile'

/** Times through with their bars' figures, which say where there's enough to go by. */
interface Side {
  readonly loops: readonly LoopAnalysis[]
  readonly bars: readonly BarFigures[]
}

/** The loudness of each bar, part by part: the primary session's, and beside it the comparison's. */
export function measureLoudness(
  primary: Side,
  before: Side,
  /** Those drawn one by one. */
  drawn: readonly LoopAnalysis[],
  song: AnalysisSong,
  practised: PractisedHands,
  parts: LoudnessBars['parts'],
): LoudnessBars {
  const noteAt = (index: number) => song.notes[index] as AnalysisNote
  const byBar = (of: readonly LoopAnalysis[], part: Hand | null) => {
    const bars = new Map<number, number[]>()
    for (const loop of of) {
      loop.notes.forEach((index, i) => {
        const { bar, hand } = noteAt(index)
        if (part !== null && hand !== part) return
        const list = bars.get(bar)
        if (list === undefined) bars.set(bar, [loop.velocity[i] as number])
        else list.push(loop.velocity[i] as number)
      })
    }
    return [...bars].sort((a, b) => a[0] - b[0])
  }
  const typical = ({ loops, bars }: Side) =>
    parts.flatMap((part) =>
      byBar(loops, part)
        // Practising one hand, a bar's figures are that hand's.
        .filter(
          ([bar]) =>
            bars.find((f) => f.bar === bar && f.hand === (practised === 'both' ? part : null))
              ?.enough,
        )
        .map(([bar, values]) => ({
          part,
          bar,
          low: quantile(values, 0.25),
          middle: quantile(values, 0.5),
          high: quantile(values, 0.75),
        })),
    )
  const own = new Set(primary.loops)
  return {
    parts,
    typical: typical(primary),
    before: typical(before).map(({ part, bar, middle }) => ({ part, bar, middle })),
    loops: drawn.flatMap((loop) =>
      parts.map((part) => ({
        part,
        primary: own.has(loop),
        bars: byBar([loop], part).map(([bar, values]) => ({ bar, middle: quantile(values, 0.5) })),
      })),
    ),
  }
}
