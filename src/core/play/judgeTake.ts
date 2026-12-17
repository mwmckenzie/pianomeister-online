import { matchTake } from './matchTake'
import { MATCHING } from './MATCHING'
import { packTakeInput } from './packTakeInput'
import { playsHand } from './playsHand'
import { practisedIn } from './practisedIn'
import type { SongKey } from './SongKey'
import { songSecAt } from './songSecAt'
import { startsPass } from './startsPass'
import type { Take } from './Take'
import { TAKE_UNITS_PER_MS, type TakeInput, type TakePedal } from './TakeInput'
import type { TakeLoop } from './TakeLoop'
import type { TakeUnit } from './TakeUnit'
import { unpackTakeInput } from './unpackTakeInput'

export interface JudgeRules {
  /** A loop is kept from this share of its notes, in percent. */
  readonly keepFrom: number
  /** The developer switch: say what would be kept, and keep everything. */
  readonly everyLoop?: boolean
}

/** In 0.1 ms since the take's start, with the input offset taken off. */
interface Span {
  readonly from: number
  readonly to: number
}

/**
 * Judges a raw take one time through at a time (milestone 18) and leaves out the input of those in
 * which too little was played: without a matched note nothing is left of one, with too few only
 * its line in `loops`. Always from the whole raw take, so it can be done again while it grows.
 */
export function judgeTake(
  take: Take,
  keys: readonly SongKey[],
  units: readonly TakeUnit[],
  rules: JudgeRules,
): Take {
  const { expected, matches } = matchTake(take, keys)
  const hands = practisedIn(take)
  const played = new Map<number, number>()
  for (const { expected: index } of matches) {
    const { note, pass } = expected[index] as (typeof expected)[number]
    const unit = units.findIndex((u) => isIn(u, (keys[note] as SongKey).startSec))
    if (unit < 0) continue
    const id = pass * units.length + unit
    played.set(id, (played.get(id) ?? 0) + 1)
  }
  const totals = units.map((unit) => writtenNotes(keys, unit, hands))

  const loops: TakeLoop[] = []
  const spans: Span[] = []
  for (const [id, span] of spansOf(take, units)) {
    const matched = played.get(id) ?? 0
    const total = totals[id % units.length] as number
    if (matched === 0 && rules.everyLoop !== true) continue
    const { startBar, endBar } = units[id % units.length] as TakeUnit
    const kept = matched * 100 >= rules.keepFrom * total
    const at = Math.max(0, Math.round(span.from))
    loops.push({ pass: Math.floor(id / units.length), startBar, endBar, at, matched, total, kept })
    if (kept) spans.push(span)
  }
  loops.sort((a, b) => a.at - b.at)
  if (rules.everyLoop === true) return { ...take, loops, everyLoop: true }

  const widest = expected.reduce((max, e) => Math.max(max, e.earlyMs, e.lateMs), 0)
  const margin = MATCHING.marginWindows * widest * TAKE_UNITS_PER_MS
  const offset = take.inputOffsetMs * TAKE_UNITS_PER_MS
  const input = within(
    unpackTakeInput(take.input),
    spans.map(({ from, to }) => ({ from: from - margin + offset, to: to + margin + offset })),
  )
  return { ...take, loops, noteCount: input.notes.length, input: packTakeInput(input) }
}

const isIn = (unit: TakeUnit, sec: number): boolean => sec >= unit.startSec && sec < unit.endSec

/** The keys there are to press: a unison of two voices or hands is one. */
function writtenNotes(
  keys: readonly SongKey[],
  unit: TakeUnit,
  hands: ReturnType<typeof practisedIn>,
): number {
  const own = keys.filter((k) => isIn(unit, k.startSec) && playsHand(hands, k.hand))
  return new Set(own.map((k) => `${k.midi}@${k.startSec.toFixed(4)}`)).size
}

/** When each time through each unit was, by pass × units + unit. */
function spansOf(take: Take, units: readonly TakeUnit[]): ReadonlyMap<number, Span> {
  const spans = new Map<number, Span>()
  let pass = 0
  take.anchors.forEach((anchor, i) => {
    if (startsPass(anchor, take.anchors[i - 1])) pass++
    const end = take.anchors[i + 1]?.at ?? take.end
    const until = songSecAt(anchor, end / TAKE_UNITS_PER_MS)
    const clock = (sec: number) =>
      anchor.at + ((sec - anchor.songSec) / anchor.rate) * 1000 * TAKE_UNITS_PER_MS
    units.forEach((unit, u) => {
      const from = Math.max(anchor.songSec, unit.startSec)
      const to = Math.min(until, unit.endSec)
      if (to <= from) return
      const id = pass * units.length + u
      const before = spans.get(id)
      spans.set(id, { from: before?.from ?? clock(from), to: clock(to) })
    })
  })
  return spans
}

/** The notes pressed in the spans, whole, and the pedal there, its position at each start included. */
function within(input: TakeInput, spans: readonly Span[]): TakeInput {
  const merged: { from: number; to: number }[] = []
  for (const span of [...spans].sort((a, b) => a.from - b.from)) {
    const last = merged[merged.length - 1]
    if (last !== undefined && span.from <= last.to) last.to = Math.max(last.to, span.to)
    else merged.push({ ...span })
  }
  const inside = (at: number) => merged.some((s) => at >= s.from && at <= s.to)
  const pedals: TakePedal[] = merged.flatMap(({ from, to }) => {
    const start = Math.max(0, Math.ceil(from))
    const before = input.pedals.filter((p) => p.at <= start).pop()
    const during = input.pedals.filter((p) => p.at > start && p.at <= to)
    return [{ at: start, value: before?.value ?? 0 }, ...during]
  })
  // Up at the very start says nothing.
  if (pedals[0]?.value === 0) pedals.shift()
  return { notes: input.notes.filter((n) => inside(n.on)), pedals }
}
