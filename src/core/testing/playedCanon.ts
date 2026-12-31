import { readFileSync } from 'node:fs'

import type { AnalysisNote, AnalysisSong } from '../analysis/AnalysisSong'
import { buildAnalysisSong } from '../analysis/buildAnalysisSong'
import { packTakeInput } from '../play/packTakeInput'
import type { Take } from '../play/Take'
import type { TakeNote } from '../play/TakeInput'
import { takeUnits } from '../play/takeUnits'
import { parseMidi } from '../song/parseMidi'
import type { LoopRange } from '../transport/LoopRange'
import { makeTake } from './makeTake'

const file = new Uint8Array(readFileSync('public/songs/canon-in-d-easy.mid'))
const song = { id: 'canon', ...parseMidi(file, { fileName: 'canon-in-d-easy.mid' }) }
/** The bundled Canon in D (easy), split at middle C: enough for tests that practise both hands. */
export const CANON: AnalysisSong = buildAnalysisSong(
  song,
  song.notes.map((n) => (n.midi >= 60 ? 'R' : 'L')).join(''),
  null,
)

/** How a note is played: ms late, another key, or null for not at all. */
export type CanonPlayer = (
  note: AnalysisNote,
  /** ms since the time through started, as the song has it, and which one it is. */
  ms: number,
  pass: number,
) => { readonly late?: number; readonly midi?: number } | null

/** A made-up take of the Canon, played by a rule. Raw, as the app stores it. */
export function playedCanon(
  loop: LoopRange,
  times: number,
  tempoPercent: number,
  player: CanonPlayer,
): Take {
  const [unit] = takeUnits(loop, CANON.barMap, CANON.tempoMap)
  if (unit === undefined) throw new Error('no bars')
  const perSec = 100_000 / tempoPercent
  const length = (unit.endSec - unit.startSec) * perSec
  const startMs = (pass: number) => 6000 + pass * length
  const notes: TakeNote[] = []
  for (let pass = 0; pass < times; pass++) {
    for (const note of CANON.notes) {
      if (note.startSec < unit.startSec || note.startSec >= unit.endSec) continue
      const ms = (note.startSec - unit.startSec) * perSec
      const played = player(note, ms, pass)
      if (played === null) continue
      const on = Math.round((startMs(pass) + ms + (played.late ?? 0)) * 10)
      const { midi = note.midi } = played
      notes.push({ midi, velocity: 80, on, off: on + 2000 })
    }
  }
  return makeTake({
    id: 'canon',
    practising: 'both',
    tempoPercent,
    loop,
    inputOffsetMs: 0,
    anchors: Array.from({ length: times }, (_, pass) => ({
      at: Math.round(startMs(pass) * 10),
      songSec: unit.startSec,
      rate: tempoPercent / 100,
      reason: pass === 0 ? ('start' as const) : ('wrap' as const),
      countInEnd: null,
    })),
    end: Math.round(startMs(times) * 10),
    noteCount: notes.length,
    input: packTakeInput({ notes: notes.sort((a, b) => a.on - b.on), pedals: [] }),
  })
}

/** The same "random" numbers from 0 to 1 every time. */
export function steadyRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0
    return state / 2 ** 32
  }
}
