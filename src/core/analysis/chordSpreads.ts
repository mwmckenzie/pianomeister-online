import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'

/** A chord of one hand, with every note of it played. */
export interface ChordSpread {
  readonly sec: number
  readonly bar: number
  /** From its first note down to its last, ms. */
  readonly spreadMs: number
  /** Each of its notes, by index, and how long after the first it went down. */
  readonly notes: readonly { readonly note: number; readonly afterMs: number }[]
}

/** The chords of a loop played whole: with a note missing, the rest isn't the chord. */
export function chordSpreads(loop: LoopAnalysis, song: AnalysisSong): readonly ChordSpread[] {
  const chords = new Map<string, { readonly note: number; readonly attack: number }[]>()
  loop.notes.forEach((index, i) => {
    const { startSec, hand } = song.notes[index] as AnalysisNote
    const key = `${startSec}:${hand}`
    const chord = chords.get(key) ?? []
    chord.push({ note: index, attack: loop.attack[i] as number })
    chords.set(key, chord)
  })
  return [...chords.values()].flatMap((played) => {
    const { note: first } = played[0] as (typeof played)[number]
    if (played.length < 2 || played.length < keysOfChord(song, first)) return []
    const start = Math.min(...played.map((p) => p.attack))
    const { startSec: sec, bar } = song.notes[first] as AnalysisNote
    const notes = played.map((p) => ({ note: p.note, afterMs: p.attack - start }))
    return [{ sec, bar, spreadMs: Math.max(...notes.map((n) => n.afterMs)), notes }]
  })
}

/** How many keys this note's chord has. Notes are in order of time, so they are next to it. */
function keysOfChord(song: AnalysisSong, index: number): number {
  const { startSec, hand } = song.notes[index] as AnalysisNote
  const pitches = new Set<number>()
  let i = index
  while (song.notes[i - 1]?.startSec === startSec) i--
  for (; song.notes[i]?.startSec === startSec; i++) {
    const note = song.notes[i] as AnalysisNote
    if (note.hand === hand) pitches.add(note.midi)
  }
  return pitches.size
}
