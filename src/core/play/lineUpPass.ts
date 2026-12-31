import type { ExpectedNote } from './ExpectedNote'
import { followDrift, type Moment } from './followDrift'
import { followLimitMs } from './followLimitMs'
import { FOLLOWING } from './FOLLOWING'
import type { TimedKey } from './matchNotes'

/** Notes this close together are one moment. */
const SAME_MS = 1

/** Where the player was against the song during one time through. */
export interface LinedUp {
  /** How far from the song at a time of the song, ms: negative is ahead. */
  shiftAt(atMs: number): number
  /** Keys found there. */
  readonly hits: number
  /** Keys the same playing finds between two times if the song's notes are put in a wrong order. */
  chance(fromMs: number, toMs: number): number
}

/** Follows the player through the notes of one time through; null with nothing to follow. */
export function lineUpPass(
  notes: readonly ExpectedNote[],
  played: readonly TimedKey[],
): LinedUp | null {
  const moments: { readonly atMs: number; readonly keys: number[] }[] = []
  for (const { atMs, midi } of [...notes].sort((a, b) => a.atMs - b.atMs)) {
    const last = moments[moments.length - 1]
    if (last === undefined || atMs - last.atMs > SAME_MS) moments.push({ atMs, keys: [midi] })
    else if (!last.keys.includes(midi)) last.keys.push(midi)
  }
  const first = moments[0]?.atMs
  const end = moments[moments.length - 1]?.atMs
  if (first === undefined || end === undefined) return null
  const maxMs = followLimitMs(end - first)
  const reach = maxMs + FOLLOWING.nearMs
  const presses = new Map<number, number[]>()
  for (const { midi, atMs } of played) {
    if (atMs < first - reach || atMs > end + reach) continue
    const same = presses.get(midi)
    if (same === undefined) presses.set(midi, [atMs])
    else same.push(atMs)
  }
  if (presses.size === 0) return null

  const { shiftMs, hits } = followDrift(moments, presses, maxMs)
  let wrong: readonly (readonly number[])[] | null = null
  return {
    hits: hits.reduce((a, b) => a + b, 0),
    shiftAt(atMs) {
      let lo = 0
      let hi = moments.length - 1
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1
        if ((moments[mid] as Moment).atMs <= atMs) lo = mid
        else hi = mid - 1
      }
      const from = moments[lo] as Moment
      const to = moments[lo + 1]
      const a = shiftMs[lo] as number
      if (to === undefined || atMs <= from.atMs) return a
      const share = (atMs - from.atMs) / (to.atMs - from.atMs)
      return a + ((shiftMs[lo + 1] as number) - a) * share
    },
    chance(fromMs, toMs) {
      // The same rhythm and the same keys, so as easy to hit by accident as the song itself.
      wrong ??= wrongOrders(moments.length).map(
        (order) =>
          followDrift(
            moments.map(({ atMs }, i) => ({ atMs, keys: moments[order[i] as number]?.keys ?? [] })),
            presses,
            maxMs,
          ).hits,
      )
      return Math.max(
        ...wrong.map((found) =>
          found.reduce((sum, n, i) => {
            const { atMs } = moments[i] as Moment
            return atMs >= fromMs - SAME_MS && atMs < toMs - SAME_MS ? sum + n : sum
          }, 0),
        ),
      )
    },
  }
}

/** Backwards, and two shuffles that are always the same ones. */
function wrongOrders(count: number): readonly (readonly number[])[] {
  const order = Array.from({ length: count }, (_, i) => i)
  let seed = 18
  const shuffled = () => {
    const out = [...order]
    for (let i = count - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1_103_515_245) + 12_345) & 0x7fffffff
      const j = (seed >> 8) % (i + 1)
      ;[out[i], out[j]] = [out[j] as number, out[i] as number]
    }
    return out
  }
  return [[...order].reverse(), shuffled(), shuffled()]
}
