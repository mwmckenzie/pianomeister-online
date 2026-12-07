import type { BarMap } from '../../timing/BarMap'
import type { HandCageStats } from './HandCageStats'

/** Wider than this is a stretch for "longest stretch held" (the spec's sanity target). */
const STRETCH = 10

/**
 * One hand's cage stats (milestone 11.5, the review sheet): `spans` are its cages (positions,
 * or By bar's bars), `moves` its changes of position with their spans (null for By bar, which
 * has no move timing: its moves are counted as changes of range between consecutive cages).
 */
export function cageStats(
  spans: readonly {
    readonly lo: number
    readonly hi: number
    readonly start: number
    readonly end: number
  }[],
  moves: readonly { readonly start: number; readonly end: number }[] | null,
  barMap: BarMap,
  comfortSpan: number,
): HandCageStats {
  const length = (s: { start: number; end: number }) => Math.max(0, s.end - s.start)
  const total = spans.reduce((sum, s) => sum + length(s), 0)
  const beats = (s: { start: number; end: number }) =>
    length(s) / barMap.ticksPerBeat(Math.max(barMap.firstBar, barMap.tickToPosition(s.start).bar))
  const first = Math.min(...spans.map((s) => s.start))
  const last = Math.max(...spans.map((s) => s.end))
  const bars =
    spans.length === 0
      ? 0
      : barMap.tickToPosition(last - 1).bar - barMap.tickToPosition(first).bar + 1
  const changes =
    moves?.length ??
    spans.filter((s, i) => i > 0 && (s.lo !== spans[i - 1]?.lo || s.hi !== spans[i - 1]?.hi)).length
  return {
    averageWidth:
      total === 0 ? 0 : spans.reduce((sum, s) => sum + (s.hi - s.lo) * length(s), 0) / total,
    aboveComfort:
      total === 0
        ? 0
        : spans.filter((s) => s.hi - s.lo > comfortSpan).reduce((sum, s) => sum + length(s), 0) /
          total,
    movesPerBar: bars === 0 ? 0 : changes / bars,
    longestStretchBeats: Math.max(0, ...spans.filter((s) => s.hi - s.lo > STRETCH).map(beats)),
    freeMoves:
      moves === null
        ? null
        : moves.length === 0
          ? 1
          : moves.filter((m) => m.end > m.start).length / moves.length,
  }
}
