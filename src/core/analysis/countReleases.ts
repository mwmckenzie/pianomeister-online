import type { AnalysisRules } from './AnalysisRules'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'
import { releaseBandMs } from './releaseBandMs'
import type { ReleaseCounts } from './ReleaseCounts'

/** The releases over these loops, in groups: `groupOf` gives a note's, null to leave it out. */
export function countReleases<K>(
  loops: readonly LoopAnalysis[],
  song: AnalysisSong,
  rules: AnalysisRules,
  groupOf: (note: AnalysisNote, index: number) => K | null,
): ReadonlyMap<K, ReleaseCounts> {
  type Counts = { -readonly [P in keyof ReleaseCounts]: ReleaseCounts[P] }
  const groups = new Map<K, Counts>()
  for (const loop of loops) {
    loop.notes.forEach((index, i) => {
      const note = song.notes[index] as AnalysisNote
      const release = loop.release[i]
      const group = groupOf(note, index)
      if (release == null || group === null) return
      const counts = groups.get(group) ?? { ...NO_RELEASES }
      groups.set(group, counts)
      const band = releaseBandMs(note, loop.tempoPercent, rules)
      if (Math.abs(release) <= band) counts.inTime++
      else if (release > 0) counts.heldOver++
      else {
        counts.early++
        if (loop.pedalled[i] === 1) counts.earlyPedalled++
      }
    })
  }
  return groups
}

export const NO_RELEASES: ReleaseCounts = { inTime: 0, early: 0, earlyPedalled: 0, heldOver: 0 }
