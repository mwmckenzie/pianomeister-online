import { readFileSync } from 'node:fs'

import { buildAnalysisSong } from '../src/core/analysis/buildAnalysisSong'
import { packHands } from '../src/core/play/packHands'
import { packTakeInput } from '../src/core/play/packTakeInput'
import type { PractisedHands } from '../src/core/play/PractisedHands'
import { playsHand } from '../src/core/play/playsHand'
import type { Take } from '../src/core/play/Take'
import { TakeJudge } from '../src/core/play/TakeJudge'
import type { TakeNote, TakePedal } from '../src/core/play/TakeInput'
import { takeUnits } from '../src/core/play/takeUnits'
import { parseMidi } from '../src/core/song/parseMidi'
import { SONG_IDS } from './support'

const file = new Uint8Array(readFileSync('public/songs/minuet-in-g.mid'))
const song = { id: SONG_IDS.minuet, ...parseMidi(file, { fileName: 'minuet-in-g.mid' }) }
/** The Minuet's hands as the app detects them: the two parts are on tracks of their own. */
const tracks = [...new Set(song.notes.map((n) => n.track))].sort((a, b) => a - b)
const hands = song.notes.map((n) => (n.track === tracks[0] ? 'R' : 'L')).join('')
export const MINUET = buildAnalysisSong(song, hands, null)

export interface Practice {
  readonly id: string
  readonly startedAt: number
  readonly loop: { readonly startBar: number; readonly endBar: number }
  readonly times: number
  readonly tempoPercent?: number
  readonly practising?: PractisedHands
  /** How one note is played: ms late, ms from its end at the release, velocity; null: not. */
  readonly play: (
    note: (typeof MINUET.notes)[number],
    time: number,
  ) => { readonly late?: number; readonly release?: number; readonly velocity?: number } | null
  readonly pedals?: readonly TakePedal[]
}

/** A take of the Minuet as the app stores it: played by a rule, then judged as the app does. */
export function practisedTake(practice: Practice): Take {
  const { loop, times, tempoPercent = 100, practising = 'right' } = practice
  const units = takeUnits(loop, MINUET.barMap, MINUET.tempoMap)
  const [unit] = units
  if (unit === undefined) throw new Error('no bars')
  const perSec = 100_000 / tempoPercent
  const length = (unit.endSec - unit.startSec) * perSec
  const starts = Array.from({ length: times }, (_, time) => 500 + time * length)
  const own = MINUET.notes.filter((n) => n.startSec >= unit.startSec && n.startSec < unit.endSec)
  const notes = starts.flatMap((start, time) =>
    own.flatMap((note): TakeNote[] => {
      const played = playsHand(practising, note.hand) ? practice.play(note, time) : null
      if (played === null) return []
      const at = (sec: number) => start + (sec - unit.startSec) * perSec
      const on = Math.max(0, at(note.startSec) + (played.late ?? 0))
      const off = Math.max(on + 5, at(note.endSec) + (played.release ?? 0))
      const velocity = played.velocity ?? 80
      return [{ midi: note.midi, velocity, on: Math.round(on * 10), off: Math.round(off * 10) }]
    }),
  )
  const raw: Take = {
    id: practice.id,
    profileId: 'default',
    songId: SONG_IDS.minuet,
    bookmarkId: null,
    startedAt: practice.startedAt,
    practising,
    tempoPercent,
    loop,
    hands: packHands(hands),
    inputOffsetMs: 0,
    anchors: starts.map((start, time) => ({
      at: Math.round(start * 10),
      songSec: unit.startSec,
      rate: tempoPercent / 100,
      reason: time === 0 ? 'start' : 'wrap',
      countInEnd: null,
    })),
    end: Math.round((500 + times * length) * 10),
    noteCount: notes.length,
    input: packTakeInput({
      notes: notes.sort((a, b) => a.on - b.on),
      pedals: practice.pedals ?? [],
    }),
  }
  return new TakeJudge(MINUET.notes, units).judge(raw, { keepFrom: 50, windowBeats: 0.25 })
}

/** Takes as the seed script can pass them to the page: their bytes as plain numbers. */
export const asRows = (takes: readonly Take[]) =>
  takes.map((take) => ({ ...take, hands: [...take.hands], input: [...take.input] }))
