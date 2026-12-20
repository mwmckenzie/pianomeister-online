import type { AnalysisRules } from './AnalysisRules'
import type { AnalysisNote } from './AnalysisSong'

/** How far from a note's written end a release still counts as in time, at the tempo played. */
export function releaseBandMs(
  note: Pick<AnalysisNote, 'startSec' | 'endSec' | 'beatSec'>,
  tempoPercent: number,
  rules: AnalysisRules,
): number {
  const perSec = 100_000 / tempoPercent
  return Math.max(
    rules.releaseMinMs,
    Math.min(
      rules.releaseBeats * note.beatSec * perSec,
      rules.releaseShare * (note.endSec - note.startSec) * perSec,
    ),
  )
}
