import type { HandMove } from './HandMove'
import type { HandPosition } from './HandPosition'
import { OUTLINE_RULES } from './OUTLINE_RULES'

/**
 * Zero-time moves (milestone 11.5, review round 5): a move with less free time than
 * OUTLINE_RULES.minRibbonBeats has no ribbon. The position it leaves lasts until the next
 * starts, so the two outlines meet directly (one border between them) and a note sounding in
 * that sliver stays inside the old one.
 */
export function snapShortMoves(
  positions: readonly HandPosition[],
  moves: readonly HandMove[],
  beat: (tick: number) => number,
): { readonly positions: HandPosition[]; readonly moves: HandMove[] } {
  const ends = new Map<HandPosition, number>()
  const out = moves.map((m) => {
    if (m.end - m.start >= beat(m.end) * OUTLINE_RULES.minRibbonBeats) return m
    const from = positions.find((p) => p.hand === m.hand && p.end === m.start)
    if (from !== undefined) ends.set(from, m.end)
    return { ...m, start: m.end }
  })
  return {
    positions: positions.map((p) => {
      const end = ends.get(p)
      return end === undefined ? p : { ...p, end }
    }),
    moves: out,
  }
}
