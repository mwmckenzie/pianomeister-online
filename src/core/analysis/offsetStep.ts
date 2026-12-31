import type { Onset } from './loopOnsets'
import { quantile } from './quantile'

/** How far to either side of a change is close to it, in beats. */
const NEAR_BEATS = 2

/** Where the player's offset changed: from about one distance from the song to another. */
export interface OffsetStep {
  /** The bar it changed in. */
  readonly bar: number
  /** How much of the time through was over by then, 0 to 1. */
  readonly at: number
  /** The middle offset before and after, ms. */
  readonly beforeMs: number
  readonly afterMs: number
  /** Most of it came within a few beats; otherwise the player got there bit by bit. */
  readonly sudden: boolean
}

/** The one step that explains the offsets best; null with fewer than two moments. */
export function offsetStep(onsets: readonly Onset[]): OffsetStep | null {
  const first = onsets[0]
  const last = onsets[onsets.length - 1]
  if (first === undefined || last === undefined || onsets.length < 2) return null
  const total = onsets.reduce((sum, o) => sum + o.offsetMs, 0)
  let before = 0
  let best = -1
  let found = 1
  for (let i = 1; i < onsets.length; i++) {
    before += (onsets[i - 1] as Onset).offsetMs
    const after = total - before
    // The higher this is, the less two levels leave unexplained.
    const explained = before ** 2 / i + after ** 2 / (onsets.length - i)
    if (explained <= best) continue
    best = explained
    found = i
  }
  const middle = (of: readonly Onset[]) =>
    quantile(
      of.map((o) => o.offsetMs),
      0.5,
    )
  const { sec, bar, beatSec } = onsets[found] as Onset
  const beforeMs = middle(onsets.slice(0, found))
  const afterMs = middle(onsets.slice(found))
  const beats = (from: number, to: number) =>
    onsets.filter((o, i) => {
      if (i === found - 1) return from < 0
      const at = (o.sec - sec) / beatSec
      return at >= from - 0.001 && at < to - 0.001
    })
  const at = middle(beats(0, NEAR_BEATS)) - middle(beats(-NEAR_BEATS, 0))
  return {
    bar,
    at: (sec - first.sec) / (last.sec - first.sec),
    beforeMs,
    afterMs,
    sudden: at * (afterMs - beforeMs) > 0 && Math.abs(at) >= Math.abs(afterMs - beforeMs) / 2,
  }
}
