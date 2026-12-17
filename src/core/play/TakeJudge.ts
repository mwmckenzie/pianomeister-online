import { matchTake } from './matchTake'
import { MATCHING } from './MATCHING'
import { packTakeInput } from './packTakeInput'
import { playsHand } from './playsHand'
import { practisedIn } from './practisedIn'
import type { SongKey } from './SongKey'
import { songSecAt } from './songSecAt'
import { startsPass } from './startsPass'
import type { Take } from './Take'
import { TAKE_UNITS_PER_MS, type TakeInput, type TakeNote, type TakePedal } from './TakeInput'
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

/** A time through that ended this long ago is settled: no press can change it any more. */
const SETTLED = 10_000 * TAKE_UNITS_PER_MS

/**
 * Judges a raw take one time through at a time (milestone 18) and leaves out the input of those in
 * which too little was played: without a matched note nothing is left of one, with too few only
 * its line in `loops`.
 *
 * A take is judged at each write as it grows, also while the song plays. Times through that ended a
 * while ago keep their result, so a long stretch costs no more at its end than at its start; what
 * comes out is the same as judging it once, at the end.
 */
export class TakeJudge {
  private rules: JudgeRules | null = null
  /** Times through before this one are settled. */
  private settled = 0
  private loops: TakeLoop[] = []
  private spans: Span[] = []
  private widest = 0

  /** `units` must be those of the take's loop (takeUnits). */
  constructor(
    private readonly keys: readonly SongKey[],
    private readonly units: readonly TakeUnit[],
  ) {}

  /** The raw take as it is now: the same one at each call, only longer. */
  judge(take: Take, rules: JudgeRules): Take {
    if (rules.keepFrom !== this.rules?.keepFrom || rules.everyLoop !== this.rules.everyLoop) {
      this.settled = 0
      this.loops = []
      this.spans = []
      this.rules = rules
    }
    const input = unpackTakeInput(take.input)
    const { loops, spans } = this.judgeNew(take, input)
    const all = [...this.loops, ...loops]
    const kept = [...this.spans, ...spans]
    this.settle(take, loops, spans)
    if (rules.everyLoop === true) return { ...take, loops: all, everyLoop: true }

    const margin = MATCHING.marginWindows * this.widest * TAKE_UNITS_PER_MS
    const offset = take.inputOffsetMs * TAKE_UNITS_PER_MS
    const left = within(
      input,
      kept.map(({ from, to }) => ({ from: from - margin + offset, to: to + margin + offset })),
    )
    return { ...take, loops: all, noteCount: left.notes.length, input: packTakeInput(left) }
  }

  /** The times through that aren't settled, each `spans` entry one that is kept. */
  private judgeNew(
    take: Take,
    input: TakeInput,
  ): { readonly loops: TakeLoop[]; readonly spans: Span[] } {
    const { keys, units } = this
    const { keepFrom, everyLoop } = this.rules as JudgeRules
    const starts = passStarts(take)
    // From a while before them: notes near the edge are matched with what was there too.
    const edge = (take.anchors[starts[this.settled] ?? 0]?.at ?? 0) - SETTLED
    let first = this.settled
    while (first > 0 && (take.anchors[starts[first] as number]?.at ?? 0) > edge) first--
    const recent: Take =
      first === 0
        ? take
        : {
            ...take,
            anchors: take.anchors.slice(starts[first]),
            input: packTakeInput({
              notes: notesFrom(input.notes, take.anchors[starts[first] as number]?.at ?? 0),
              pedals: [],
            }),
          }
    const { expected, matches } = matchTake(recent, keys)
    this.widest = expected.reduce((max, e) => Math.max(max, e.earlyMs, e.lateMs), this.widest)

    const played = new Map<number, number>()
    for (const { expected: index } of matches) {
      const { note, pass } = expected[index] as (typeof expected)[number]
      const unit = units.findIndex((u) => isIn(u, (keys[note] as SongKey).startSec))
      if (unit < 0) continue
      const id = pass * units.length + unit
      played.set(id, (played.get(id) ?? 0) + 1)
    }
    const hands = practisedIn(take)
    const totals = units.map((unit) => writtenNotes(keys, unit, hands))
    const loops: TakeLoop[] = []
    const spans: Span[] = []
    for (const [id, span] of [...spansOf(recent, units)].sort((a, b) => a[1].from - b[1].from)) {
      const pass = first + Math.floor(id / units.length)
      if (pass < this.settled) continue
      const matched = played.get(id) ?? 0
      const total = totals[id % units.length] as number
      if (matched === 0 && everyLoop !== true) continue
      const { startBar, endBar } = units[id % units.length] as TakeUnit
      const kept = matched > 0 && matched * 100 >= keepFrom * total
      const at = Math.max(0, Math.round(span.from))
      loops.push({ pass, startBar, endBar, at, matched, total, kept })
      if (kept) spans.push(span)
    }
    return { loops, spans }
  }

  private settle(take: Take, loops: readonly TakeLoop[], spans: readonly Span[]): void {
    const starts = passStarts(take)
    let next = this.settled
    // One is over where the next starts.
    while (
      next + 1 < starts.length &&
      (take.anchors[starts[next + 1] as number]?.at ?? Infinity) <= take.end - SETTLED
    ) {
      next++
    }
    if (next === this.settled) return
    const until = take.anchors[starts[next] as number]?.at ?? 0
    this.loops.push(...loops.filter((l) => l.pass < next))
    this.spans.push(...spans.filter((s) => s.from < until))
    this.settled = next
  }
}

/** The anchor each time through starts at. */
function passStarts(take: Take): number[] {
  const out = [0]
  take.anchors.forEach((anchor, i) => {
    if (startsPass(anchor, take.anchors[i - 1])) out.push(i)
  })
  return out
}

function notesFrom(notes: readonly TakeNote[], at: number): readonly TakeNote[] {
  const first = notes.findIndex((n) => n.on >= at)
  return first < 0 ? [] : notes.slice(first)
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
  for (const span of spans) {
    const last = merged[merged.length - 1]
    if (last !== undefined && span.from <= last.to) last.to = Math.max(last.to, span.to)
    else merged.push({ ...span })
  }
  const notes: TakeNote[] = []
  const pedals: TakePedal[] = []
  // All in order of time: one walk through each.
  let n = 0
  let p = 0
  let value = 0
  for (const { from, to } of merged) {
    while ((input.notes[n]?.on ?? Infinity) < from) n++
    for (; (input.notes[n]?.on ?? Infinity) <= to; n++) notes.push(input.notes[n] as TakeNote)
    const start = Math.max(0, Math.ceil(from))
    for (; (input.pedals[p]?.at ?? Infinity) <= start; p++) value = input.pedals[p]?.value ?? 0
    // Up at the very start says nothing.
    if (value > 0 || pedals.length > 0) pedals.push({ at: start, value })
    for (; (input.pedals[p]?.at ?? Infinity) <= to; p++) {
      const change = input.pedals[p] as TakePedal
      pedals.push(change)
      value = change.value
    }
  }
  return { notes, pedals }
}
