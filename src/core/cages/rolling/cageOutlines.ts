import type { Hand } from '../../hands/Hand'
import { PIANO_HIGH } from '../PIANO_HIGH'
import { PIANO_LOW } from '../PIANO_LOW'
import type { CageOutline } from './CageOutline'
import type { CageSpan } from './CageSpan'
import type { HandMove } from './HandMove'
import type { HandPosition } from './HandPosition'
import type { HandReach } from './HandReach'
import type { OutlinePoint } from './OutlinePoint'
import type { PlannerNote } from './PlannerNote'

const clampKey = (midi: number) => Math.min(PIANO_HIGH, Math.max(PIANO_LOW, midi))
const endOf = (note: PlannerNote) => Math.max(note.endTick, note.startTick + 1)
const EPSILON = 1e-6
/** Beats an edge may come in for before going out again and still be held out. */
const HOLD = 2

/**
 * What one edge must stay outside of, over a stretch of time where the same things sound: `a`
 * just after `x`, `b` just before `y`. Kept as a low edge (smaller is further out); the high
 * edge is handled negated.
 */
interface Need {
  readonly x: number
  readonly y: number
  readonly a: number
  readonly b: number
}

const keysAt = (s: CageSpan, t: number) => {
  const f = s.end === s.start ? 0 : (t - s.start) / (s.end - s.start)
  return { lo: s.lo + ((s.toLo ?? s.lo) - s.lo) * f, hi: s.hi + ((s.toHi ?? s.hi) - s.hi) * f }
}
/** A lower bound of the need inside its stretch (the true one is concave: min of lines). */
const needAt = (e: Need, t: number) =>
  e.y === e.x ? Math.min(e.a, e.b) : e.a + ((e.b - e.a) * (t - e.x)) / (e.y - e.x)

/**
 * A hand's cage drawn as one outline per stretch between moves (milestone 11.5, review rounds
 * 3 and 4, "Rolling, simplified"):
 * - it encloses the positions, the reaches and every note while the hand holds it (until it
 *   lets go: `until`), so a reach is a bulge of the outline, not a box of its own;
 * - each edge holds one value a beat (`beatTicks`), the widest that beat needs, joined to the
 *   next by a short slope, gliding beats too (round 4: ramps drawn through a run spiked where a
 *   reach landed on a beat line; as steps a beat long, every slope is monotonic);
 * - an edge that would come in and go out again within HOLD beats stays out (round 4: a ground
 *   bass in eighths otherwise notches in and out every beat);
 * - smoothing only ever moves an edge out: a final pass pushes out any part of a line that
 *   would cut a note, so no note is ever outside (the hard rule).
 */
export function cageOutlines(
  hand: Hand,
  positions: readonly HandPosition[],
  moves: readonly HandMove[],
  reaches: readonly HandReach[],
  notes: readonly PlannerNote[],
  until: (note: PlannerNote) => number,
  time: {
    readonly beat: (tick: number) => number
    readonly beatTicks: (from: number, to: number) => readonly number[]
  },
): CageOutline[] {
  const mine = positions.filter((p) => p.hand === hand).sort((a, b) => a.start - b.start)
  const handMoves = moves.filter((m) => m.hand === hand)
  // Stretches between moves: positions that touch with no move between them.
  const pieces: HandPosition[][] = []
  for (const p of mine) {
    const piece = pieces[pieces.length - 1]
    const last = piece?.[piece.length - 1]
    if (
      piece !== undefined &&
      last !== undefined &&
      p.start === last.end &&
      !handMoves.some((m) => m.start === last.end)
    ) {
      piece.push(p)
    } else pieces.push([p])
  }
  const played = notes
    .map((n) => ({ key: clampKey(n.midi), start: n.startTick, end: Math.min(endOf(n), until(n)) }))
    .filter((n) => n.end > n.start)
  return pieces.map((piece) => {
    const start = (piece[0] as HandPosition).start
    const end = (piece[piece.length - 1] as HandPosition).end
    const clip = <S extends { start: number; end: number }>(s: S) => ({
      ...s,
      start: Math.max(start, s.start),
      end: Math.min(end, s.end),
    })
    const things: CageSpan[] = [
      ...piece,
      ...reaches.filter((r) => r.hand === hand).map(clip),
      ...played.map((n) => clip({ lo: n.key, hi: n.key, start: n.start, end: n.end })),
    ].filter((s) => s.end > s.start)
    const lows: Need[] = []
    const highs: Need[] = []
    const ticks = [...new Set([start, end, ...things.flatMap((s) => [s.start, s.end])])].sort(
      (a, b) => a - b,
    )
    things.sort((a, b) => a.start - b.start)
    let next = 0
    let active: CageSpan[] = []
    for (let i = 1; i < ticks.length; i++) {
      const x = ticks[i - 1] as number
      const y = ticks[i] as number
      while (next < things.length && (things[next] as CageSpan).start <= x) {
        active.push(things[next] as CageSpan)
        next++
      }
      active = active.filter((s) => s.end > x)
      if (active.length === 0) continue
      const atX = active.map((s) => keysAt(s, x))
      const atY = active.map((s) => keysAt(s, y))
      lows.push({
        x,
        y,
        a: Math.min(...atX.map((k) => k.lo)),
        b: Math.min(...atY.map((k) => k.lo)),
      })
      highs.push({
        x,
        y,
        a: -Math.max(...atX.map((k) => k.hi)),
        b: -Math.max(...atY.map((k) => k.hi)),
      })
    }
    // A part beat under half a beat at either end joins its neighbour, so an edge doesn't step
    // just after the outline starts or just before it ends (review round 4).
    const lines = time.beatTicks(start, end).filter((t) => t > start && t < end)
    if (lines.length > 0 && (lines[0] as number) - start < time.beat(start) / 2) lines.shift()
    const lastLine = lines[lines.length - 1]
    if (lastLine !== undefined && end - lastLine < time.beat(lastLine) / 2) lines.pop()
    const grid = [start, ...lines, end]
    const lo = edge(lows, grid, time.beat)
    const hi = edge(highs, grid, time.beat).map((p) => ({ tick: p.tick, key: -p.key }))
    return { hand, start, end, lo, hi }
  })
}

/** One edge, as a low edge: plateaus a beat long, held out over short dips, pushed out to fit. */
function edge(
  needs: readonly Need[],
  grid: readonly number[],
  beat: (tick: number) => number,
): OutlinePoint[] {
  const minOver = (t0: number, t1: number) => {
    let v = Infinity
    for (const e of needs) if (e.y > t0 && e.x < t1) v = Math.min(v, e.a, e.b)
    return v
  }
  const n = grid.length - 1
  const len = (k: number) => (grid[k + 1] as number) - (grid[k] as number)
  // The short slope at each beat line: an eighth of a beat each side, less in short beats.
  const margin = grid.map((t, k) =>
    k === 0 || k === n ? 0 : Math.min(beat(t) / 8, len(k - 1) / 4, len(k) / 4),
  )
  const value = grid
    .slice(0, n)
    .map((t, k) =>
      minOver(t - (margin[k] as number), (grid[k + 1] as number) + (margin[k + 1] as number)),
    )
  holdOut(value)
  let points: OutlinePoint[] = []
  for (let k = 0; k < n; k++) {
    const v = value[k] as number
    points.push(
      { tick: (grid[k] as number) + (margin[k] as number), key: v },
      { tick: (grid[k + 1] as number) - (margin[k + 1] as number), key: v },
    )
  }
  // One point per tick, and none in the middle of a flat stretch.
  points = points.filter((p, i) => {
    const q = points[i - 1]
    return q === undefined || q.tick !== p.tick || q.key !== p.key
  })
  points = points.filter((p, i) => {
    const q = points[i - 1]
    const r = points[i + 1]
    return q === undefined || r === undefined || q.key !== p.key || r.key !== p.key
  })
  // Push out any line that would cut what it must enclose (exact: a line against a stretch's
  // lower bound is worst at the stretch's ends).
  const out = points.map(() => 0)
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1] as OutlinePoint
    const q = points[i] as OutlinePoint
    if (q.tick <= p.tick) continue
    let worst = 0
    for (const e of needs) {
      if (e.y <= p.tick || e.x >= q.tick) continue
      for (const t of [Math.max(e.x, p.tick), Math.min(e.y, q.tick)]) {
        const line = p.key + ((q.key - p.key) * (t - p.tick)) / (q.tick - p.tick)
        worst = Math.max(worst, line - needAt(e, t))
      }
    }
    out[i - 1] = Math.max(out[i - 1] as number, worst)
    out[i] = Math.max(out[i] as number, worst)
  }
  // Whole keys, rounded outwards.
  return points.map((p, i) => ({
    tick: p.tick,
    key: Math.floor(p.key - (out[i] as number) + EPSILON),
  }))
}

/**
 * Holds an edge (low-edge values, one a beat) out over dips: beats further in than the beats
 * either side, for at most HOLD beats, move out to the nearer of those two. The outline's ends
 * count as out, so an edge never comes in for its first or last HOLD beats and a short stay in
 * a position is a box (review round 4: Canon's ground bass stepped inside each half-bar). Only
 * ever out.
 */
function holdOut(value: number[]): void {
  const n = value.length
  const at = (i: number) => (i < 0 || i >= n ? -Infinity : (value[i] as number))
  for (let changed = true; changed;) {
    changed = false
    for (let i = -1; i < n; i++) {
      for (let j = i + 2; j <= Math.min(n, i + HOLD + 1); j++) {
        // Both ends the outline's: the whole stay held at its widest.
        const fill = i < 0 && j >= n ? Math.min(...value) : Math.max(at(i), at(j))
        for (let k = Math.max(0, i + 1); k < Math.min(n, j); k++) {
          if ((value[k] as number) > fill) {
            value[k] = fill
            changed = true
          }
        }
      }
    }
  }
}
