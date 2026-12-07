import type { BarMap } from '../../timing/BarMap'
import type { HandPosition } from './HandPosition'
import type { HandRest } from './HandRest'
import type { PlannerNote } from './PlannerNote'

const endOf = (note: PlannerNote) => Math.max(note.endTick, note.startTick + 1)

/**
 * The parts of a hand's positions in bars where it plays nothing (milestone 11.5): drawn at
 * the "Carried bars" strength, as By bar draws its rest bars. Consecutive bars join.
 */
export function handRests(
  positions: readonly HandPosition[],
  notes: readonly PlannerNote[],
  barMap: BarMap,
): HandRest[] {
  const out: HandRest[] = []
  for (const p of positions) {
    let bar = barMap.tickToPosition(p.start).bar
    for (let start = barMap.barStartTick(bar); start < p.end; start = barMap.barStartTick(++bar)) {
      const end = barMap.barEndTick(bar)
      if (notes.some((n) => n.startTick < end && endOf(n) > start)) continue
      const piece = { hand: p.hand, start: Math.max(start, p.start), end: Math.min(end, p.end) }
      if (piece.end <= piece.start) continue
      const last = out[out.length - 1]
      if (last !== undefined && last.hand === piece.hand && last.end === piece.start) {
        out[out.length - 1] = { ...last, end: piece.end }
      } else out.push(piece)
    }
  }
  return out
}
