import type { Hand } from '../../hands/Hand'
import { PIANO_HIGH } from '../PIANO_HIGH'
import { PIANO_LOW } from '../PIANO_LOW'
import type { CageOverlap } from './CageOverlap'
import type { HandMove } from './HandMove'
import type { HandPosition } from './HandPosition'
import type { PlannerNote } from './PlannerNote'

type Mutable<T> = { -readonly [K in keyof T]: T[K] }

const endOf = (note: PlannerNote) => Math.max(note.endTick, note.startTick + 1)
const during = (a: { start: number; end: number }, b: { start: number; end: number }) =>
  a.start < b.end && b.start < a.end
const sharesKeys = (a: { lo: number; hi: number }, b: { lo: number; hi: number }) =>
  Math.max(a.lo, b.lo) <= Math.min(a.hi, b.hi)

/**
 * Keeps the hands' cages apart (milestone 11.5, step 4, rule 6), in the spec's order:
 * 1. shift a position within its spare room (it must still cover every note sounding in it);
 * 2. delay a move until the other hand has left the keys it moves into;
 * 3. otherwise the notes really cross or share keys: keep both and record the overlap.
 * Never adds a move. `notes` are each hand's notes, for the spare room.
 */
export function resolveOverlaps(
  positions: readonly HandPosition[],
  moves: readonly HandMove[],
  notes: Readonly<Record<Hand, readonly PlannerNote[]>>,
): {
  readonly positions: HandPosition[]
  readonly moves: HandMove[]
  readonly overlaps: CageOverlap[]
} {
  const ps: Mutable<HandPosition>[] = positions.map((p) => ({ ...p }))
  const ms: Mutable<HandMove>[] = moves.map((m) => ({ ...m }))
  // Each move joins a hand's position ending at its start to the one starting at its end.
  const ends = (m: HandMove) => ({
    from: ps.find(
      (p) => p.hand === m.hand && p.end === m.start && p.lo === m.from.lo && p.hi === m.from.hi,
    ),
    to: ps.find(
      (p) => p.hand === m.hand && p.start === m.end && p.lo === m.to.lo && p.hi === m.to.hi,
    ),
  })
  const linked = ms.map(ends)
  const range = (p: HandPosition) => {
    const sounding = notes[p.hand].filter((n) => n.startTick < p.end && endOf(n) > p.start)
    const width = p.hi - p.lo
    const low = Math.min(...sounding.map((n) => n.midi))
    const high = Math.max(...sounding.map((n) => n.midi))
    return {
      min: Math.max(PIANO_LOW, sounding.length > 0 ? high - width : PIANO_LOW),
      max: Math.min(PIANO_HIGH - width, sounding.length > 0 ? low : PIANO_HIGH - width),
    }
  }
  const clashes = (p: HandPosition, lo: number, hi: number) =>
    ps.some((o) => o.hand !== p.hand && during(o, p) && sharesKeys(o, { lo, hi }))
  const shift = (p: Mutable<HandPosition>, by: number) => {
    linked.forEach((link, i) => {
      const m = ms[i] as Mutable<HandMove>
      if (link.from === p) m.from = { lo: p.lo + by, hi: p.hi + by }
      if (link.to === p) m.to = { lo: p.lo + by, hi: p.hi + by }
    })
    p.lo += by
    p.hi += by
  }

  // 1. Spare room: the upper hand up, the lower one down, as far as needed and allowed.
  for (const a of ps) {
    for (const b of ps) {
      if (a.hand !== 'right' || b.hand !== 'left' || !during(a, b) || !sharesKeys(a, b)) continue
      const [upper, lower] = a.lo + a.hi >= b.lo + b.hi ? [a, b] : [b, a]
      const need = lower.hi - upper.lo + 1
      const up = Math.min(need, range(upper).max - upper.lo)
      const down = Math.min(need - Math.max(0, up), lower.lo - range(lower).min)
      if (up < 0 || down < 0 || up + down < need) continue
      const upperClear = !clashes(upper, upper.lo + up, upper.hi + up) || up === 0
      const lowerClear = !clashes(lower, lower.lo - down, lower.hi - down) || down === 0
      // Both shifts at once, then checked: a shift must not run into another position.
      shift(upper, up)
      shift(lower, -down)
      if (!(upperClear && lowerClear) || clashes(upper, upper.lo, upper.hi)) {
        shift(upper, -up)
        shift(lower, down)
      }
    }
  }

  // 2. Delay: a move into keys the other hand still holds waits until it leaves, as long as it
  //    still arrives by its first onset.
  ms.forEach((m, i) => {
    const link = linked[i]
    const leaving = ps.filter(
      (o) => o.hand !== m.hand && sharesKeys(o, m.to) && o.end > m.start && o.end <= m.end,
    )
    if (leaving.length === 0 || link?.from === undefined) return
    const at = Math.max(...leaving.map((o) => o.end))
    m.start = at
    link.from.end = at
  })

  // 3. What still overlaps is real.
  const overlaps: CageOverlap[] = []
  for (const r of ps) {
    for (const l of ps) {
      if (r.hand !== 'right' || l.hand !== 'left' || !during(r, l) || !sharesKeys(r, l)) continue
      overlaps.push({
        lo: Math.max(r.lo, l.lo),
        hi: Math.min(r.hi, l.hi),
        start: Math.max(r.start, l.start),
        end: Math.min(r.end, l.end),
      })
    }
  }
  overlaps.sort((a, b) => a.start - b.start || a.lo - b.lo)
  return { positions: ps, moves: ms, overlaps }
}
