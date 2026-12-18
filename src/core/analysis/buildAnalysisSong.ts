import type { Hand } from '../hands/Hand'
import { songKeys } from '../play/songKeys'
import type { Song } from '../song/Song'
import { BarMap } from '../timing/BarMap'
import type { MeterOverride } from '../timing/MeterOverride'
import { TempoMap } from '../timing/TempoMap'
import type { AnalysisSong } from './AnalysisSong'

/** A note this near a beat, in beats, is on it. */
const ON_BEAT = 1e-3

/** `hands`: a letter per note of the song (R, L, or - for a hidden one, left out), as packHands. */
export function buildAnalysisSong(
  song: Song,
  hands: string,
  override: MeterOverride | null,
): AnalysisSong {
  const barMap = BarMap.fromSong(song, override)
  const tempoMap = new TempoMap(song.ppq, song.tempoEvents)
  const notes = song.notes.flatMap((note, i) => {
    const hand: Hand | null = hands[i] === 'R' ? 'right' : hands[i] === 'L' ? 'left' : null
    return hand === null ? [] : [{ ...note, hand }]
  })
  const keys = songKeys(notes, barMap, tempoMap)
  return {
    barMap,
    tempoMap,
    pedalUps: song.pedalIntervals.map((p) => tempoMap.tickToSeconds(p.endTick)),
    notes: notes.map((note, i) => {
      const { bar, beat, beatFraction } = barMap.tickToPosition(note.startTick)
      return {
        ...(keys[i] as (typeof keys)[number]),
        endSec: tempoMap.tickToSeconds(note.endTick),
        bar,
        beat: beat + beatFraction,
        onBeat: beatFraction < ON_BEAT || beatFraction > 1 - ON_BEAT,
        velocity: note.velocity,
      }
    }),
  }
}
