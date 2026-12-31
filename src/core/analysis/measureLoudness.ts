import type { Hand } from '../hands/Hand'
import type { PractisedHands } from '../play/PractisedHands'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { BarFigures } from './BarFigures'
import type { LoopAnalysis } from './LoopAnalysis'
import type { LoudnessBars } from './LoudnessBars'
import { quantile } from './quantile'

/** Each bar's loudness: over all the loops, and in each of those drawn. */
export function measureLoudness(
  loops: readonly LoopAnalysis[],
  drawn: readonly LoopAnalysis[],
  /** Those of the last session. */
  recent: ReadonlySet<LoopAnalysis>,
  song: AnalysisSong,
  practised: PractisedHands,
  handsKnown: boolean,
  figures: readonly BarFigures[],
): LoudnessBars {
  const noteAt = (index: number) => song.notes[index] as AnalysisNote
  const played = new Set(loops.flatMap((l) => l.notes.map((n) => noteAt(n).hand)))
  const parts: readonly (Hand | null)[] =
    practised !== 'both'
      ? [practised]
      : handsKnown
        ? (['right', 'left'] as const).filter((hand) => played.has(hand))
        : [null]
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
  // Practising one hand, a bar's figures are that hand's.
  const isEnough = (bar: number, part: Hand | null) =>
    figures.find((f) => f.bar === bar && f.hand === (practised === 'both' ? part : null))?.enough

  return {
    parts,
    typical: parts.flatMap((part) =>
      byBar(loops, part)
        .filter(([bar]) => isEnough(bar, part))
        .map(([bar, values]) => ({
          part,
          bar,
          low: quantile(values, 0.25),
          middle: quantile(values, 0.5),
          high: quantile(values, 0.75),
        })),
    ),
    loops: drawn.flatMap((loop) =>
      parts.map((part) => ({
        part,
        recent: recent.has(loop),
        bars: byBar([loop], part).map(([bar, values]) => ({ bar, middle: quantile(values, 0.5) })),
      })),
    ),
  }
}
