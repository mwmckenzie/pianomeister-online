import { readFileSync } from 'node:fs'

import type { AnalysisSong } from '../analysis/AnalysisSong'
import { buildAnalysisSong } from '../analysis/buildAnalysisSong'
import { packHands } from '../play/packHands'
import { packTakeInput } from '../play/packTakeInput'
import { playsHand } from '../play/playsHand'
import type { PractisedHands } from '../play/PractisedHands'
import type { Take, TakeAnchor } from '../play/Take'
import type { TakeNote, TakePedal } from '../play/TakeInput'
import { parseMidi } from '../song/parseMidi'
import type { LoopRange } from '../transport/LoopRange'
import type { MeterOverride } from '../timing/MeterOverride'

/** A bundled song with a hand per track, as the app detects these, for made-up playing. */
export function playedSong(fileName: string, override: MeterOverride | null = null) {
  const file = new URL(`../../../public/songs/${fileName}`, import.meta.url)
  const source = { id: 'song', ...parseMidi(new Uint8Array(readFileSync(file)), { fileName }) }
  const right = Math.min(...source.notes.map((n) => n.track))
  const hands = source.notes.map((n) => (n.track === right ? 'R' : 'L')).join('')
  return { source, hands, song: buildAnalysisSong(source, hands, override) }
}

interface Playing {
  readonly song: AnalysisSong
  readonly loop: LoopRange | null
  /** Bars played each time, if not the loop: a time through cut short, or started inside it. */
  readonly bars?: LoopRange
  readonly times?: number
  readonly tempoPercent?: number
  readonly practising?: PractisedHands
  readonly inputOffsetMs?: number
  /** How late each note is, ms; null: not played. */
  readonly late?: (note: AnalysisSong['notes'][number], time: number) => number | null
  readonly extra?: readonly TakeNote[]
  readonly pedals?: readonly TakePedal[]
  readonly anchors?: (made: readonly TakeAnchor[]) => readonly TakeAnchor[]
}

/** The take's first time through starts half a second in. */
export const PLAYED_FROM_MS = 500

/** A take of a song played by a rule. Times in it include the input offset, as recorded. */
export function playedTake(p: Playing): Take {
  const { song, times = 1, tempoPercent = 100, practising = 'both', inputOffsetMs = 0 } = p
  const { barMap, tempoMap } = song
  const bars = p.bars ?? p.loop ?? { startBar: barMap.firstBar, endBar: barMap.barCount }
  const from = tempoMap.tickToSeconds(barMap.barStartTick(bars.startBar))
  const to = tempoMap.tickToSeconds(barMap.barEndTick(bars.endBar))
  const perSec = 100_000 / tempoPercent
  const startOf = (time: number) => PLAYED_FROM_MS + time * (to - from) * perSec
  const notes: TakeNote[] = [...(p.extra ?? [])]
  for (let time = 0; time < times; time++) {
    for (const note of song.notes) {
      if (note.startSec < from || note.startSec >= to || !playsHand(practising, note.hand)) continue
      const late = p.late === undefined ? 0 : p.late(note, time)
      if (late === null) continue
      const at = (sec: number) =>
        Math.round((startOf(time) + (sec - from) * perSec + late + inputOffsetMs) * 10)
      const { midi, velocity } = note
      notes.push({ midi, velocity, on: at(note.startSec), off: at(note.endSec) - 200 })
    }
  }
  const made = Array.from({ length: times }, (_, time): TakeAnchor => ({
    at: Math.round(startOf(time) * 10),
    songSec: from,
    rate: tempoPercent / 100,
    reason: time === 0 ? 'start' : 'wrap',
    countInEnd: null,
  }))
  return {
    id: 'take',
    profileId: 'default',
    songId: 'song',
    bookmarkId: null,
    startedAt: 1_000_000,
    practising,
    tempoPercent,
    loop: p.loop,
    hands: packHands(''),
    inputOffsetMs,
    anchors: p.anchors?.(made) ?? made,
    end: Math.round(startOf(times) * 10),
    noteCount: notes.length,
    input: packTakeInput({ notes: notes.sort((a, b) => a.on - b.on), pedals: p.pedals ?? [] }),
  }
}
