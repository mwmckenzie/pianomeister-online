import type { ControlTiming } from './BenchResult'
import type { ControlSummary } from './ControlSummary'
import { percentile } from './stats'

const round = (x: number) => Number(x.toFixed(2))

/** A `controls` cell's timings per action, in the order the actions first came. */
export function summarizeControls(timings: readonly ControlTiming[]): readonly ControlSummary[] {
  const byAction = new Map<string, ControlTiming[]>()
  for (const t of timings) byAction.set(t.action, [...(byAction.get(t.action) ?? []), t])
  return [...byAction].map(([action, uses]) => {
    const calls = uses.map((u) => u.callMs)
    const firsts = uses.flatMap((u) => (u.firstNoteMs === null ? [] : [u.firstNoteMs]))
    return {
      action,
      count: uses.length,
      callMedianMs: round(percentile(calls, 50)),
      callWorstMs: round(Math.max(...calls)),
      stale: uses.reduce((sum, u) => sum + u.stale, 0),
      firstNoteMedianMs: firsts.length === 0 ? null : round(percentile(firsts, 50)),
      firstNoteWorstMs: firsts.length === 0 ? null : round(Math.max(...firsts)),
    }
  })
}
