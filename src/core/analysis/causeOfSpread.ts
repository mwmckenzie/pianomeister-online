import type { AnalysisSong } from './AnalysisSong'
import { besideNeighbours } from './besideNeighbours'
import { ENOUGH } from './ENOUGH'
import { figureOf } from './figureOf'
import { findJumps } from './findJumps'
import type { LoopAnalysis } from './LoopAnalysis'
import { PACE } from './PACE'
import { quantile } from './quantile'
import type { SpreadCause } from './SpreadCause'
import { withoutJumps } from './withoutJumps'

/**
 * What most of a session's attack spread comes from, if it's over the limit a tempo holds within.
 * Jumps and pauses first: taken out, less than half of it is left. Then pace, of what they leave:
 * beside the notes around them the presses are less uneven by more than half of the whole spread.
 * Of every figure the middle loop's counts, as everywhere.
 */
export function causeOfSpread(
  loops: readonly LoopAnalysis[],
  song: AnalysisSong,
  limitMs: number,
): SpreadCause | null {
  const found = loops.map((loop) => {
    const jumps = findJumps(loop, song)
    return { loop, jumps, rest: withoutJumps(loop, jumps, song) }
  })
  const middle = (values: readonly number[]) =>
    values.length < ENOUGH.loops ? null : quantile(values, 0.5)
  const spreadOf = (of: readonly LoopAnalysis[]) =>
    middle(of.flatMap((loop) => figureOf(loop.attack)?.spread ?? []))
  const spread = spreadOf(loops)
  const smooth = spreadOf(found.map((f) => f.rest))
  if (spread === null || smooth === null || spread <= limitMs) return null

  const most = PACE.mostShare * spread
  if (spread - smooth > most) return { kind: 'jumps', at: byBar(found.flatMap((f) => f.jumps)) }
  const left = middle(found.flatMap((f) => besideNeighbours(f.rest, song) ?? []))
  // A pause that let the song catch up made the spread smaller: without it there'd be more, but
  // pace can't have made more than there is.
  return left !== null && Math.min(spread, smooth) - left > most ? { kind: 'pace' } : null
}

function byBar(jumps: readonly { readonly bar: number; readonly ms: number }[]) {
  return [...new Set(jumps.map((j) => j.bar))]
    .sort((a, b) => a - b)
    .map((bar) => {
      const sizes = jumps.filter((j) => j.bar === bar).map((j) => j.ms)
      return { bar, ms: quantile(sizes, 0.5), loops: sizes.length }
    })
}
