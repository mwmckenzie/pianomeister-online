import type { Hand } from '../hands/Hand'
import type { PractisedHands } from '../play/PractisedHands'
import type { LoopRange } from '../transport/LoopRange'
import type { AnalysisRules } from './AnalysisRules'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { BarFigures } from './BarFigures'
import { chordSpreads } from './chordSpreads'
import { countReleases, NO_RELEASES } from './countReleases'
import { ENOUGH } from './ENOUGH'
import { figureOf } from './figureOf'
import { handsTogether } from './handsTogether'
import { localTempos } from './localTempos'
import type { LoopAnalysis } from './LoopAnalysis'
import { writtenNotes } from './writtenNotes'

/**
 * Every bar with its measures over the loops: of all that was practised, and practising both hands
 * also of each.
 */
export function measureBars(
  loops: readonly LoopAnalysis[],
  song: AnalysisSong,
  bars: LoopRange,
  hands: PractisedHands,
  rules: AnalysisRules,
): readonly BarFigures[] {
  const noteAt = (index: number) => song.notes[index] as AnalysisNote
  const written = writtenNotes(song, bars, hands)
  const tempos = loops.flatMap((loop) => localTempos(loop, song))
  const together = loops.flatMap((loop) => handsTogether(loop, song))
  const chords = loops.flatMap((loop) => chordSpreads(loop, song))
  const pedalBars = loops.map(
    (loop) =>
      new Set(
        loop.pedal.ups.map(
          (sec) => song.barMap.tickToPosition(song.tempoMap.secondsToTick(sec)).bar,
        ),
      ),
  )
  const releases = countReleases(loops, song, rules, (note) => `${note.bar}`)
  const releasesByHand = countReleases(loops, song, rules, (note) => `${note.bar}${note.hand}`)
  const parts: readonly (Hand | null)[] = hands === 'both' ? [null, 'right', 'left'] : [null]

  const measure = (bar: number, hand: Hand | null): BarFigures => {
    const isOwn = (index: number) =>
      noteAt(index).bar === bar && (hand === null || noteAt(index).hand === hand)
    const count = written.filter(isOwn).length
    const through = loops.filter((l) => bar >= l.startBar && bar <= l.endBar)
    const attack: number[] = []
    const release: number[] = []
    const loudness: number[] = []
    const played = through.map((loop) => {
      let notes = 0
      loop.notes.forEach((index, i) => {
        if (!isOwn(index)) return
        notes++
        attack.push(loop.attack[i] as number)
        loudness.push(loop.velocity[i] as number)
        const letGo = loop.release[i]
        if (letGo != null) release.push(letGo)
      })
      return notes
    })
    const whole = hand === null
    const extra = through.flatMap((l) => l.extraBars.filter((b) => b === bar)).length
    const possible = count * through.length
    return {
      bar,
      hand,
      enough:
        count > 0 && played.filter((n) => n >= ENOUGH.barShare * count).length >= ENOUGH.loops,
      notPlayed: possible === 0 ? 0 : 1 - attack.length / possible,
      extra: whole && through.length > 0 ? extra / through.length : 0,
      attack: figureOf(attack),
      release: figureOf(release),
      releases:
        (whole ? releases.get(`${bar}`) : releasesByHand.get(`${bar}${hand}`)) ?? NO_RELEASES,
      loudness: figureOf(loudness),
      chords: figureOf(
        chords.flatMap(({ notes: [first], spreadMs }) =>
          first !== undefined && isOwn(first.note) ? [spreadMs] : [],
        ),
      ),
      tempo: whole ? figureOf(tempos.flatMap((t) => (t.bar === bar ? [t.percent] : []))) : null,
      together: whole
        ? figureOf(together.flatMap((t) => (t.bar === bar ? [t.leftAfterMs] : [])))
        : null,
      pedalChanged: whole ? pedalBars.filter((changed) => changed.has(bar)).length : 0,
    }
  }

  const out: BarFigures[] = []
  for (let bar = bars.startBar; bar <= bars.endBar; bar++) {
    for (const hand of parts) out.push(measure(bar, hand))
  }
  return out
}
