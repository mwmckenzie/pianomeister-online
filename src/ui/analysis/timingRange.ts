import { quantile } from '@/core/analysis/quantile'

export interface TimingRange {
  readonly lo: number
  readonly hi: number
  /** Round values from lo to hi, 0 always one of them. */
  readonly ticks: readonly number[]
}

const STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000]
/** The ends go by the values themselves, unless a few reach this much further than the rest. */
const FAR = 1.5

/**
 * The scale of a chart of early and late, ms: wide enough for the values, and at least `least` to
 * either side. A few wild ones don't squeeze the rest: they're left off it, to be marked at its edge.
 */
export function timingRange(values: readonly number[], least: number, most = 7): TimingRange {
  const reach = (side: number): number => {
    const far = values.map((v) => v * side).filter((v) => v > 0)
    if (far.length === 0) return least
    const all = far.reduce((a, b) => Math.max(a, b))
    // Of all the values, not of this side's: one early press among a hundred late ones is a few.
    const usual = Math.max(
      least,
      quantile(
        values.map((v) => Math.max(0, v * side)),
        0.99,
      ),
    )
    return all > usual * FAR ? usual : Math.max(least, all)
  }
  const early = reach(-1)
  const late = reach(1)
  const step =
    STEPS.find((s) => Math.ceil(early / s) + Math.ceil(late / s) <= most) ??
    (STEPS[STEPS.length - 1] as number)
  const below = Math.ceil(early / step - 1e-9)
  const above = Math.ceil(late / step - 1e-9)
  const ticks = Array.from({ length: below + above + 1 }, (_, i) => (i - below) * step)
  return { lo: -below * step, hi: above * step, ticks }
}
