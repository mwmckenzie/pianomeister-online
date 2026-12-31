import type { Hand } from '../hands/Hand'
import type { AnalysisRules } from './AnalysisRules'
import type { AnalysisSong } from './AnalysisSong'
import { chordSpreads } from './chordSpreads'
import { countReleases, NO_RELEASES } from './countReleases'
import { figureOf } from './figureOf'
import { handsTogether } from './handsTogether'
import type { LoopAnalysis } from './LoopAnalysis'
import type { LoopFigures } from './LoopFigures'
import { loopTempo } from './loopTempo'
import { loudnessAgainstSong } from './loudnessAgainstSong'
import { pedalAgainstSong } from './pedalAgainstSong'

/** Every measure of one time through. */
export function measureLoop(
  loop: LoopAnalysis,
  song: AnalysisSong,
  rules: AnalysisRules,
): LoopFigures {
  const loudness = figureOf(loop.velocity)
  const ofHand = (hand: Hand) =>
    figureOf(loop.velocity.filter((_, i) => song.notes[loop.notes[i] as number]?.hand === hand))
  const { ups, upMs, downShare, sounding } = loop.pedal
  return {
    tempoPercent: loop.tempoPercent,
    attack: figureOf(loop.attack),
    release: figureOf(loop.release.filter((r) => r !== null)),
    releases: countReleases([loop], song, rules, () => 'all').get('all') ?? NO_RELEASES,
    tempo: loopTempo(loop, song),
    loudness: loudness && {
      ...loudness,
      softest: Math.min(...loop.velocity),
      loudest: Math.max(...loop.velocity),
    },
    loudnessByHand: { right: ofHand('right'), left: ofHand('left') },
    shape: figureOf(loudnessAgainstSong(loop, song) ?? []),
    together: figureOf(handsTogether(loop, song).map((t) => t.leftAfterMs)),
    chords: figureOf(chordSpreads(loop, song).map((c) => c.spreadMs)),
    pedal: {
      changes: ups.length,
      upMs: figureOf(upMs.filter((ms) => ms !== null))?.middle ?? null,
      againstSong: figureOf(pedalAgainstSong(loop, song)),
      downShare,
      sounding,
    },
  }
}
