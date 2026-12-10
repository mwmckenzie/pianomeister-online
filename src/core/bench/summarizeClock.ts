import type { ClockSample, ClockSummary } from './BenchResult'
import { percentile } from './stats'

/**
 * A reading whose audio clock moved on less than half the wall time, and at least this much
 * less, is part of a stall. The margin keeps the clock's own steps out: `currentTime` moves in
 * whole output buffers (tens of ms on Android), so a reading can fall one buffer behind and the
 * next one catch up without anything having stopped.
 */
export const STALL_MARGIN_MS = 30

const round = (x: number, digits = 1) => Number(x.toFixed(digits))

function median(values: readonly (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null)
  return known.length === 0 ? null : round(percentile(known, 50))
}

/** Change over the cell of a cumulative counter, or null where the browser has none. */
function delta(samples: readonly ClockSample[], pick: (s: ClockSample) => number | null) {
  const known = samples.map(pick).filter((v): v is number => v !== null)
  const first = known[0]
  const last = known[known.length - 1]
  return first === undefined || last === undefined ? null : round(last - first)
}

/**
 * The audio clock over a cell (milestone 11 Phase 4, step 1): whether it ran evenly slow, or
 * stopped in steps (underruns: the output missed its deadlines), and how what leaves the speaker
 * compares with `currentTime`. Null with fewer than two readings.
 */
export function summarizeClock(samples: readonly ClockSample[]): ClockSummary | null {
  const first = samples[0]
  const last = samples[samples.length - 1]
  if (first === undefined || last === undefined || samples.length < 2) return null
  const wallMs = last.wall - first.wall
  const audioMs = (last.audio - first.audio) * 1000
  let stalls = 0
  let stalledMs = 0
  let longestStallMs = 0
  let stall = 0
  let catchUps = 0
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]
    const b = samples[i]
    if (a === undefined || b === undefined) continue
    const wall = b.wall - a.wall
    const lost = wall - (b.audio - a.audio) * 1000
    if (lost >= STALL_MARGIN_MS && lost >= wall / 2) {
      // Consecutive stalled readings are one stall.
      if (stall === 0) stalls++
      stall += lost
      stalledMs += lost
      longestStallMs = Math.max(longestStallMs, stall)
    } else {
      stall = 0
      if (-lost >= STALL_MARGIN_MS) catchUps++
    }
  }
  const out = samples.filter((s) => s.outAudio !== null && s.outWall !== null)
  const outFirst = out[0]
  const outLast = out[out.length - 1]
  const outWallMs =
    outFirst?.outWall != null && outLast?.outWall != null ? outLast.outWall - outFirst.outWall : 0
  const outputRate =
    outWallMs > 0 && outFirst?.outAudio != null && outLast?.outAudio != null
      ? round(((outLast.outAudio - outFirst.outAudio) * 1000) / outWallMs, 4)
      : null
  // What the speaker plays at the reading's wall time, against `currentTime` then.
  const lags = out.map((s) => (s.audio - (s.outAudio ?? 0)) * 1000 - (s.wall - (s.outWall ?? 0)))
  return {
    samples: samples.length,
    rate: wallMs > 0 ? round(audioMs / wallMs, 4) : 1,
    stalls,
    stalledMs: round(stalledMs),
    longestStallMs: round(longestStallMs),
    evenLossMs: round(wallMs - audioMs - stalledMs),
    catchUps,
    outputRate,
    outputLagMs: lags.length === 0 ? null : round(percentile(lags, 50)),
    outputLagMaxMs: lags.length === 0 ? null : round(Math.max(...lags)),
    underruns: delta(samples, (s) => s.underruns),
    underrunMs: delta(samples, (s) => s.underrunMs),
    baseLatencyMs: median(samples.map((s) => s.baseLatencyMs)),
    outputLatencyMs: median(samples.map((s) => s.outputLatencyMs)),
  }
}
