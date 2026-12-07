import { outlineMoves } from '@/core/cages/rolling/outlineMoves'
import type { RollingCages } from '@/core/cages/rolling/RollingCages'
import type { Hand } from '@/core/hands/Hand'

import type { CageQuad } from './cageQuads'
import { keyLayout } from './keyLayout'
import { KEYBOARD } from './KEYBOARD'

/** A point of an edge: x in world units at a tick. */
interface EdgePoint {
  readonly tick: number
  readonly x: number
}

/**
 * An edge's x at `tick`, linear between its points. Where the edge jumps (two points on one
 * tick), `after` picks the value just after the tick, else just before.
 */
function xAt(edge: readonly EdgePoint[], tick: number, after: boolean): number {
  // After: the last point at or before the tick; before: the first point at or after it.
  let i = -1
  if (after) {
    for (let k = 0; k < edge.length && (edge[k] as EdgePoint).tick <= tick; k++) i = k
  } else {
    i = edge.length
    for (let k = edge.length - 1; k >= 0 && (edge[k] as EdgePoint).tick >= tick; k--) i = k
  }
  const at = edge[i]
  if (at !== undefined && at.tick === tick) return at.x
  // Between two points (or beyond the ends: the nearest end).
  const a = after ? at : edge[i - 1]
  const b = after ? edge[i + 1] : at
  if (a === undefined) return b?.x ?? 0
  if (b === undefined) return a.x
  return a.x + ((b.x - a.x) * (tick - a.tick)) / (b.tick - a.tick)
}

/**
 * One hand's rolling cages (milestone 11.5) as cage-layer quads, sorted by start:
 * - **each outline** (one per stretch between moves) cut into slices at every point of its
 *   edges, its comfortable position and its rests: slices join with open ends, so the outline
 *   is one shape with one border; the position is a soft tint inside it, changing over an
 *   eighth of a beat either side of a reshape so it has no edge of its own (review round 4);
 * - **move ribbons** from the end of the outline a hand leaves to the start of the next, at
 *   least an eighth of a beat long, ending at the new outline's start;
 * - **keys both hands share** (with the right hand: drawn over both cages).
 */
export function rollingCageQuads(
  plan: RollingCages,
  hand: Hand,
  beat: (tick: number) => number,
): CageQuad[] {
  const keys = keyLayout()
  const key = (midi: number) =>
    keys[Math.min(KEYBOARD.highest, Math.max(KEYBOARD.lowest, Math.round(midi))) - KEYBOARD.lowest]
  const left = (midi: number) => key(midi)?.x ?? 0
  const right = (midi: number) => {
    const k = key(midi)
    return k === undefined ? 0 : k.x + k.width
  }
  const out: CageQuad[] = []
  const positions = plan.positions.filter((p) => p.hand === hand).sort((a, b) => a.start - b.start)
  const rests = plan.rests.filter((r) => r.hand === hand)
  for (const o of plan.outlines) {
    if (o.hand !== hand || !(o.end > o.start)) continue
    const lo = o.lo.map((p) => ({ tick: p.tick, x: left(p.key) }))
    const hi = o.hi.map((p) => ({ tick: p.tick, x: right(p.key) }))
    // The comfortable position's edges, eased over an eighth of a beat at each reshape.
    const inLo: EdgePoint[] = []
    const inHi: EdgePoint[] = []
    const inside = positions.filter((p) => p.start < o.end && p.end > o.start)
    inside.forEach((p, i) => {
      const start = Math.max(o.start, p.start)
      const end = Math.min(o.end, p.end)
      const ease = Math.min(beat(start) / 8, (end - start) / 4)
      const into = i === 0 ? start : start + ease
      const outOf = i === inside.length - 1 ? end : end - Math.min(beat(end) / 8, (end - start) / 4)
      inLo.push({ tick: into, x: left(p.lo) }, { tick: outOf, x: left(p.toLo ?? p.lo) })
      inHi.push({ tick: into, x: right(p.hi) }, { tick: outOf, x: right(p.toHi ?? p.hi) })
    })
    const cuts = [
      o.start,
      o.end,
      ...[...lo, ...hi, ...inLo, ...inHi].map((p) => p.tick),
      ...rests.flatMap((r) => [r.start, r.end]),
    ].filter((t) => t >= o.start && t <= o.end)
    const ticks = [...new Set(cuts)].sort((a, b) => a - b)
    for (let i = 1; i < ticks.length; i++) {
      const a = ticks[i - 1] as number
      const b = ticks[i] as number
      const middle = (a + b) / 2
      const tint = (edge: readonly EdgePoint[], t: number, after: boolean, wide: number) =>
        edge.length === 0 ? wide : xAt(edge, t, after)
      out.push({
        x0: xAt(lo, a, true),
        x1: xAt(hi, a, true),
        x0End: xAt(lo, b, false),
        x1End: xAt(hi, b, false),
        inner: [
          tint(inLo, a, true, -1),
          tint(inHi, a, true, KEYBOARD.width + 1),
          tint(inLo, b, false, -1),
          tint(inHi, b, false, KEYBOARD.width + 1),
        ],
        kind: 'cage',
        startTick: a,
        endTick: b,
        openStart: a !== o.start,
        openEnd: b !== o.end,
        spanStart: o.start,
        spanEnd: o.end,
        carried: rests.some((r) => r.start <= middle && r.end > middle),
        deck: -1,
      })
    }
  }
  for (const m of outlineMoves(plan.outlines, plan.moves)) {
    if (m.hand !== hand) continue
    const start = Math.min(m.start, m.end - beat(m.end) / 8)
    const quad = {
      x0: left(m.from.lo),
      x1: right(m.from.hi),
      x0End: left(m.to.lo),
      x1End: right(m.to.hi),
    }
    out.push({
      ...quad,
      inner: [quad.x0 - 2, quad.x1 + 2, quad.x0End - 2, quad.x1End + 2],
      kind: 'ribbon',
      startTick: start,
      endTick: m.end,
      // The outlines it joins draw the ends.
      openStart: true,
      openEnd: true,
      spanStart: start,
      spanEnd: m.end,
      carried: false,
      deck: -1,
    })
  }
  if (hand === 'right') {
    for (const s of plan.overlaps) {
      if (!(s.end > s.start)) continue
      const x0 = left(s.lo)
      const x1 = right(s.hi)
      out.push({
        x0,
        x1,
        x0End: x0,
        x1End: x1,
        inner: [x0 - 2, x1 + 2, x0 - 2, x1 + 2],
        kind: 'shared',
        startTick: s.start,
        endTick: s.end,
        openStart: false,
        openEnd: false,
        spanStart: s.start,
        spanEnd: s.end,
        carried: false,
        deck: -1,
      })
    }
  }
  return out.sort((a, b) => a.startTick - b.startTick)
}
