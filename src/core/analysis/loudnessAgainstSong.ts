import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'
import { quantile } from './quantile'

/** A passage with no more loudness values than this has no shape to compare with. */
const FLAT = 2

/**
 * For each note played, how much louder (or softer) it was than the song's shape asks: both
 * against their own middle, so playing softer throughout isn't a difference. Null where the file
 * has no shape, as in about half of the library.
 */
export function loudnessAgainstSong(
  loop: LoopAnalysis,
  song: AnalysisSong,
): readonly number[] | null {
  const written = loop.notes.map((index) => (song.notes[index] as AnalysisNote).velocity)
  if (new Set(written).size <= FLAT) return null
  const own = quantile(loop.velocity, 0.5)
  const asked = quantile(written, 0.5)
  return loop.velocity.map((v, i) => v - own - ((written[i] as number) - asked))
}
