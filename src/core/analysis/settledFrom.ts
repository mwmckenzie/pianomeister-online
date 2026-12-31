import { ENOUGH } from './ENOUGH'
import type { Onset } from './loopOnsets'

/**
 * Where a time through that started off the song's time has settled: the index of the moment from
 * which its tempo counts. That's where the offsets bend, if they first close in on the song and a
 * line with that bend fits them clearly better than a straight one; otherwise the start, as nothing
 * was being made up for.
 */
export function settledFrom(onsets: readonly Onset[], openingMs: number): number {
  const first = onsets[0]
  const last = onsets[onsets.length - 1]
  if (first === undefined || last === undefined) return 0
  const length = last.sec - first.sec
  const points = onsets.map((o) => [o.sec - first.sec, o.offsetMs] as const)
  const straight = bentFit(points, null)
  let found = 0
  let least = straight.error * (1 - ENOUGH.bendGain)
  points.forEach(([sec], i) => {
    if (sec < ENOUGH.startBeats * first.beatSec * 0.999 || sec > length * ENOUGH.settleShare) return
    if (length - sec < ENOUGH.driftBeats * first.beatSec * 0.999) return
    const { error, slope } = bentFit(points, sec)
    if (slope * openingMs >= 0 || error >= least) return
    least = error
    found = i
  })
  return found
}

/** The best line through the points, bent at `bend`: its slope before the bend and what's left over. */
function bentFit(
  points: readonly (readonly [number, number])[],
  bend: number | null,
): { readonly error: number; readonly slope: number } {
  const columns = [
    points.map(([sec]) => sec),
    ...(bend === null ? [] : [points.map(([sec]) => Math.max(0, sec - bend))]),
  ]
  // One column after the other, each freed of those before it (Gram–Schmidt).
  const basis: (readonly number[])[] = [points.map(() => 1)]
  for (const column of columns) {
    basis.push(basis.reduce((v, b) => minus(v, b, dot(v, b) / dot(b, b)), column))
  }
  const values = points.map(([, ms]) => ms)
  const share = basis.map((b) => (dot(b, b) < 1e-9 ? 0 : dot(values, b) / dot(b, b)))
  const rest = basis.reduce((v, b, i) => minus(v, b, share[i] as number), values)
  const [, line, hinge] = basis
  // The hinge's share takes some of the plain slope with it.
  const shared =
    hinge === undefined || line === undefined || columns[1] === undefined
      ? 0
      : dot(columns[1], line) / dot(line, line)
  return { error: dot(rest, rest), slope: (share[1] ?? 0) - (share[2] ?? 0) * shared }
}

const dot = (a: readonly number[], b: readonly number[]): number =>
  a.reduce((sum, v, i) => sum + v * (b[i] as number), 0)
const minus = (a: readonly number[], b: readonly number[], times: number): readonly number[] =>
  a.map((v, i) => v - times * (b[i] as number))
