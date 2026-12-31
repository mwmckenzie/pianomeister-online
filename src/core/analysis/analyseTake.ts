import { PEDAL_DOWN } from '../input/InputPedal'
import { judgeMatch } from '../play/judgeMatch'
import { matchTake } from '../play/matchTake'
import { songSecAt } from '../play/songSecAt'
import type { Take, TakeAnchor } from '../play/Take'
import { TAKE_UNITS_PER_MS, type TakeNote } from '../play/TakeInput'
import { takeUnits } from '../play/takeUnits'
import { unitSpans } from '../play/unitSpans'
import { unpackTakeInput } from '../play/unpackTakeInput'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import { driftAgrees } from './driftAgrees'
import type { LoopAnalysis } from './LoopAnalysis'
import { loopTempo } from './loopTempo'
import { pedalDuring } from './pedalDuring'
import type { TakeAnalysis } from './TakeAnalysis'

export interface AnalysisOptions {
  /** The matching window, as a share of the meter's beat. */
  readonly windowBeats: number
  /** A time through is measured from this share of its notes, in percent. */
  readonly keepFrom: number
}

/** Stored to 0.1 ms, as takes are. */
const round = (ms: number): number => Math.round(ms * 10) / 10

/**
 * A take against the song as its hands and bars are now (milestone 18): what each time through can
 * be used for, and the measured ones' presses.
 */
export function analyseTake(
  take: Take,
  song: AnalysisSong,
  { windowBeats, keepFrom }: AnalysisOptions,
): TakeAnalysis {
  const units = takeUnits(take.loop, song.barMap, song.tempoMap)
  const spans = unitSpans(take, units)
  const match = matchTake(take, song.notes, windowBeats)
  const { expected, matches, extra, followed } = match
  const times = judgeMatch(take, match, song.notes, units, keepFrom)
  const input = unpackTakeInput(take.input)
  const perSec = 100_000 / take.tempoPercent
  const offset = take.inputOffsetMs * TAKE_UNITS_PER_MS

  const byPass = new Map<number, { index: number; press: TakeNote; attack: number }[]>()
  for (const match of matches) {
    const { note: index, pass } = expected[match.expected] as (typeof expected)[number]
    const played = {
      index,
      press: input.notes[match.played] as TakeNote,
      attack: match.offsetMs,
    }
    const same = byPass.get(pass)
    if (same === undefined) byPass.set(pass, [played])
    else same.push(played)
  }
  const pedalAt = (at: number): number => {
    let value = 0
    for (const pedal of input.pedals) {
      if (pedal.at > at) break
      value = pedal.value
    }
    return value
  }

  const loops = times.flatMap((loop): LoopAnalysis[] => {
    if (loop.result !== 'measured') return []
    const { pass, startBar, endBar } = loop
    const unit = units.findIndex((u) => u.startBar === startBar && u.endBar === endBar)
    const span = spans.get(pass * units.length + unit)
    if (unit < 0 || span === undefined) return []
    // Someone who was followed came to each bar earlier or later than the song did.
    const line = followed.get(pass)
    const shift = (at: number) =>
      line === undefined ? 0 : line.shiftAt(at / TAKE_UNITS_PER_MS) * TAKE_UNITS_PER_MS
    const from = span.from + shift(span.from) + offset
    const to = span.to + shift(span.to) + offset
    const songSec = (at: number) => {
      const own = at - offset
      const then = own - shift(own - shift(own))
      return songSecIn(take, Math.min(Math.max(then, span.from), span.to - 1))
    }
    const noteOf = (index: number) => song.notes[index] as AnalysisNote
    const played = (byPass.get(pass) ?? [])
      .filter(({ index }) => noteOf(index).bar >= startBar && noteOf(index).bar <= endBar)
      .sort((a, b) => a.index - b.index)
    return [
      {
        pass,
        startBar,
        endBar,
        startedAt: Math.round(take.startedAt + loop.at / TAKE_UNITS_PER_MS),
        tempoPercent: take.tempoPercent,
        notes: played.map((p) => p.index),
        attack: played.map((p) => round(p.attack)),
        release: played.map(({ index, press, attack }) => {
          if (press.off === null) return null
          const { startSec, endSec } = noteOf(index)
          const heldMs = (press.off - press.on) / TAKE_UNITS_PER_MS
          return round(attack + heldMs - (endSec - startSec) * perSec)
        }),
        pedalled: played.map(({ press }) =>
          press.off !== null && pedalAt(press.off) >= PEDAL_DOWN ? 1 : 0,
        ),
        velocity: played.map((p) => p.press.velocity),
        extraBars: extra.flatMap((i) => {
          const { on } = input.notes[i] as TakeNote
          if (on < from || on >= to) return []
          return [song.barMap.tickToPosition(song.tempoMap.secondsToTick(songSec(on))).bar]
        }),
        pedal: pedalDuring(input, from, to, songSec),
      },
    ]
  })
  // A high drift the notes themselves don't bear out: the player wasn't where they were followed to.
  const lost = new Set(
    loops
      .filter((loop) => {
        const tempo = loopTempo(loop, song)
        return tempo !== null && !driftAgrees(tempo)
      })
      .map(idOf),
  )
  return {
    takeId: take.id,
    times: times.map((time) => (lost.has(idOf(time)) ? { ...time, result: 'unclear' } : time)),
    loops: loops.filter((loop) => !lost.has(idOf(loop))),
  }
}

const idOf = ({ pass, startBar }: { readonly pass: number; readonly startBar: number }): string =>
  `${pass}:${startBar}`

/** Where the song was at a time of the take, its input offset taken off. */
function songSecIn(take: Take, at: number): number {
  let anchor = take.anchors[0] as TakeAnchor
  for (const next of take.anchors) if (next.at <= at) anchor = next
  return songSecAt(anchor, at / TAKE_UNITS_PER_MS)
}
