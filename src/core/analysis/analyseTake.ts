import { PEDAL_DOWN } from '../input/InputPedal'
import { matchTake } from '../play/matchTake'
import { songSecAt } from '../play/songSecAt'
import type { Take, TakeAnchor } from '../play/Take'
import { TAKE_UNITS_PER_MS, type TakeNote } from '../play/TakeInput'
import { takeUnits } from '../play/takeUnits'
import { unitSpans } from '../play/unitSpans'
import { unpackTakeInput } from '../play/unpackTakeInput'
import type { AnalysisNote, AnalysisSong } from './AnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'
import { pedalDuring } from './pedalDuring'
import type { TakeAnalysis } from './TakeAnalysis'

export interface AnalysisOptions {
  /** The matching window, as a share of the meter's beat. */
  readonly windowBeats: number
  /** The minimum in percent, for takes recorded with every loop in them (the developer switch). */
  readonly keepFrom: number
}

/** Stored to 0.1 ms, as takes are. */
const round = (ms: number): number => Math.round(ms * 10) / 10

/**
 * A take's kept loops against the song as its hands and bars are now (milestone 18). Takes from
 * before milestone 18 say nothing about their loops and give none.
 */
export function analyseTake(
  take: Take,
  song: AnalysisSong,
  { windowBeats, keepFrom }: AnalysisOptions,
): TakeAnalysis {
  const kept = (take.loops ?? []).filter((l) =>
    take.everyLoop === true ? l.matched > 0 && l.matched * 100 >= keepFrom * l.total : l.kept,
  )
  if (kept.length === 0) return { takeId: take.id, loops: [] }
  const units = takeUnits(take.loop, song.barMap, song.tempoMap)
  const spans = unitSpans(take, units)
  const { expected, matches, extra } = matchTake(take, song.notes, windowBeats)
  const input = unpackTakeInput(take.input)
  const perSec = 100_000 / take.tempoPercent
  const offset = take.inputOffsetMs * TAKE_UNITS_PER_MS
  const songSec = (at: number) => songSecIn(take, at - offset)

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

  const loops = kept.flatMap((loop): LoopAnalysis[] => {
    const { pass, startBar, endBar } = loop
    // With another meter set since, its bars may not be ones the take is judged by any more.
    const unit = units.findIndex((u) => u.startBar === startBar && u.endBar === endBar)
    const span = spans.get(pass * units.length + unit)
    if (unit < 0 || span === undefined) return []
    const from = span.from + offset
    const to = span.to + offset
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
  return { takeId: take.id, loops }
}

/** Where the song was at a time of the take, its input offset taken off. */
function songSecIn(take: Take, at: number): number {
  let anchor = take.anchors[0] as TakeAnchor
  for (const next of take.anchors) if (next.at <= at) anchor = next
  return songSecAt(anchor, at / TAKE_UNITS_PER_MS)
}
