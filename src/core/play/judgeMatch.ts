import type { ExpectedNote } from './ExpectedNote'
import { followedAstray } from './followedAstray'
import { FOLLOWING } from './FOLLOWING'
import type { LinedUp } from './lineUpPass'
import type { TakeMatch } from './matchTake'
import { playsHand } from './playsHand'
import { practisedIn } from './practisedIn'
import type { SongKey } from './SongKey'
import type { Take } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'
import type { TakeLoop } from './TakeLoop'
import type { TakeUnit } from './TakeUnit'
import { unitSpans } from './unitSpans'

/** Each time through a take's units, by its match, in order of time. */
export function judgeMatch(
  take: Take,
  match: TakeMatch,
  keys: readonly SongKey[],
  units: readonly TakeUnit[],
  /** Measured from this share of its notes, in percent. */
  keepFrom: number,
): readonly TakeLoop[] {
  const { expected, matches, pressedAt, played, followed } = match
  const unitOf = (note: number) => units.findIndex((u) => isIn(u, (keys[note] as SongKey).startSec))
  const count = (notes: readonly ExpectedNote[]) => {
    const out = new Map<number, number>()
    for (const { note, pass } of notes) {
      const unit = unitOf(note)
      if (unit < 0) continue
      const id = pass * units.length + unit
      out.set(id, (out.get(id) ?? 0) + 1)
    }
    return out
  }
  const matchedIn = count(matches.map((m) => expected[m.expected] as ExpectedNote))
  const wentByIn = count(expected.filter((e) => !e.other))
  const hands = practisedIn(take)
  const isAstray = (pass: number, id: number): boolean | null => {
    const unit = units[id % units.length] as TakeUnit
    const isHere = (n: ExpectedNote) =>
      !n.other && n.pass === pass && isIn(unit, (keys[n.note] as SongKey).startSec)
    const notes = expected.filter(isHere)
    const first = notes[0]
    if (first === undefined) return null
    const matched = new Map(
      matches.flatMap((m) => {
        const note = expected[m.expected] as ExpectedNote
        return isHere(note) ? [[m.played, note] as const] : []
      }),
    )
    const beatMs = ((keys[first.note] as SongKey).beatSec * 100_000) / take.tempoPercent
    // The other hand's presses aren't in the order of these notes.
    const own = played.map((press, i) => (pressedAt[i] === null ? { ...press, atMs: NaN } : press))
    return followedAstray(notes, own, matched, beatMs)
  }
  const totals = units.map((unit) => writtenNotes(keys, unit, hands))

  return [...unitSpans(take, units)]
    .sort((a, b) => a[1].from - b[1].from)
    .flatMap(([id, span]): TakeLoop[] => {
      const pass = Math.floor(id / units.length)
      const { startBar, endBar } = units[id % units.length] as TakeUnit
      const total = totals[id % units.length] as number
      const matched = matchedIn.get(id) ?? 0
      const wentBy = wentByIn.get(id) ?? 0
      const line = followed.get(pass)
      const from = span.from / TAKE_UNITS_PER_MS
      const to = span.to / TAKE_UNITS_PER_MS
      const start = from + (line?.shiftAt(from) ?? 0)
      const end = to + (line?.shiftAt(to) ?? 0)
      const presses = pressedAt.filter((at) => at !== null && at >= start && at < end).length

      const fits = matched >= FOLLOWING.fit * Math.min(wentBy, Math.max(presses, matched))
      const enough = (notes: number) => total > 0 && notes > 0 && notes * 100 >= keepFrom * total
      const isFollowedRight = (by: LinedUp): boolean => {
        const astray = isAstray(pass, id)
        if (astray === true) return false
        // Enough to measure, and the order of the pitches agrees: chance has no say in it.
        if (astray === false && enough(matched)) return true
        return matched >= FOLLOWING.overChance * by.chance(from, to)
      }
      const linedUp =
        matched >= Math.min(FOLLOWING.minNotes, total) &&
        fits &&
        (line === undefined || isFollowedRight(line))
      // Cut short, it can line up and still be too little to measure.
      const result = linedUp
        ? enough(matched)
          ? 'measured'
          : 'below'
        : enough(presses)
          ? 'unclear'
          : matched > 0
            ? 'below'
            : null
      if (result === null) return []
      return [{ pass, startBar, endBar, at: Math.max(0, Math.round(span.from)), result }]
    })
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
