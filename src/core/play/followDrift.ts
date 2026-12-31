import { FOLLOWING } from './FOLLOWING'

/** A moment of the song with the keys to press at it, in ms on the take's clock. */
export interface Moment {
  readonly atMs: number
  readonly keys: readonly number[]
}

export interface Followed {
  /** Per moment, how far from the song the player was, ms: negative is ahead. */
  readonly shiftMs: readonly number[]
  /** Per moment, how many of its keys were pressed there. */
  readonly hits: readonly number[]
}

/**
 * The offset that explains most presses, free to move slowly as the song goes on: a best path
 * through (moment, offset), where each key found pays and each move costs. Linear in the moments.
 */
export function followDrift(
  moments: readonly Moment[],
  presses: ReadonlyMap<number, readonly number[]>,
  maxMs: number,
): Followed {
  const { stepMs, nearMs, moveCost, startCost } = FOLLOWING
  const middle = Math.floor(maxMs / stepMs)
  const count = 2 * middle + 1
  const shift = (state: number) => (state - middle) * stepMs
  const move = (moveCost * stepMs) / 1000
  let score = new Float64Array(count)
  for (let i = 0; i < count; i++) score[i] = (-Math.abs(shift(i)) / 1000) * startCost
  const key = new Float64Array(count)
  const cameFrom: Int16Array[] = []

  for (const { atMs, keys } of moments) {
    const next = Float64Array.from(score)
    const from = new Int16Array(count)
    for (let i = 0; i < count; i++) from[i] = i
    const step = (i: number, before: number) => {
      const moved = (next[before] as number) - move
      if (moved <= (next[i] as number)) return
      next[i] = moved
      from[i] = from[before] as number
    }
    for (let i = 1; i < count; i++) step(i, i - 1)
    for (let i = count - 2; i >= 0; i--) step(i, i + 1)
    for (const midi of keys) {
      key.fill(0)
      for (const press of presses.get(midi) ?? []) {
        const off = press - atMs
        const lo = Math.max(0, Math.ceil((off - nearMs) / stepMs) + middle)
        const hi = Math.min(count - 1, Math.floor((off + nearMs) / stepMs) + middle)
        for (let i = lo; i <= hi; i++) {
          // Nearer pays a little more, so the path goes through the middle of the presses.
          const worth = 1 - (0.3 * Math.abs(off - shift(i))) / nearMs
          if (worth > (key[i] as number)) {
            next[i] = (next[i] as number) + worth - (key[i] as number)
            key[i] = worth
          }
        }
      }
    }
    cameFrom.push(from)
    score = next
  }

  let state = middle
  score.forEach((s, i) => {
    if (s > (score[state] as number)) state = i
  })
  const shiftMs = Array.from<number>({ length: moments.length }).fill(0)
  for (let m = moments.length - 1; m >= 0; m--) {
    shiftMs[m] = shift(state)
    state = cameFrom[m]?.[state] ?? middle
  }
  const hits = moments.map(({ atMs, keys }, m) => {
    const at = atMs + (shiftMs[m] as number)
    return keys.filter((midi) => presses.get(midi)?.some((p) => Math.abs(p - at) <= nearMs)).length
  })
  return { shiftMs, hits }
}
