import type { PractisedHands } from '../play/PractisedHands'
import type { LoopRange } from '../transport/LoopRange'
import type { AnalysisRules } from './AnalysisRules'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import { chordSpreads } from './chordSpreads'
import { countReleases, NO_RELEASES } from './countReleases'
import { ENOUGH } from './ENOUGH'
import type { Figure } from './Figure'
import { figureOf } from './figureOf'
import { handsTogether } from './handsTogether'
import { localTempos } from './localTempos'
import type { LoopAnalysis } from './LoopAnalysis'
import type { NoteFigures } from './NoteFigures'
import { writtenNotes } from './writtenNotes'

/** Values by a note's index, or by a moment of the song. */
type Values = Map<number, number[]>

function add(values: Values, key: number, value: number): void {
  const list = values.get(key)
  if (list === undefined) values.set(key, [value])
  else list.push(value)
}

function figure(values: Values, key: number): Figure | null {
  const list = values.get(key) ?? []
  return list.length < ENOUGH.notePresses ? null : figureOf(list)
}

/** Every written note of these bars and hands, with its measures over the loops. */
export function measureNotes(
  loops: readonly LoopAnalysis[],
  song: AnalysisSong,
  bars: LoopRange,
  hands: PractisedHands,
  rules: AnalysisRules,
): readonly NoteFigures[] {
  const attack: Values = new Map()
  const release: Values = new Map()
  const loudness: Values = new Map()
  const inChord: Values = new Map()
  const tempo: Values = new Map()
  const together: Values = new Map()
  for (const loop of loops) {
    loop.notes.forEach((note, i) => {
      add(attack, note, loop.attack[i] as number)
      add(loudness, note, loop.velocity[i] as number)
      const letGo = loop.release[i]
      if (letGo != null) add(release, note, letGo)
    })
    for (const { fromSec, percent } of localTempos(loop, song)) add(tempo, fromSec, percent)
    for (const { sec, leftAfterMs } of handsTogether(loop, song)) add(together, sec, leftAfterMs)
    for (const chord of chordSpreads(loop, song)) {
      for (const { note, afterMs } of chord.notes) add(inChord, note, afterMs)
    }
  }
  const releases = countReleases(loops, song, rules, (_, index) => index)
  return writtenNotes(song, bars, hands).map((index) => {
    const { bar, startSec, onBeat, hand } = song.notes[index] as AnalysisNote
    return {
      note: index,
      loops: loops.filter((l) => bar >= l.startBar && bar <= l.endBar).length,
      played: attack.get(index)?.length ?? 0,
      attack: figure(attack, index),
      release: figure(release, index),
      releases: releases.get(index) ?? NO_RELEASES,
      loudness: figure(loudness, index),
      tempo: onBeat ? figure(tempo, startSec) : null,
      together: hand === 'left' ? figure(together, startSec) : null,
      inChord: figure(inChord, index),
    }
  })
}
