import type { ProbeEvent } from '../probe/ProbeEvent'
import type { CellProbe, ProbeMessages } from './BenchResult'

/** A tick shorter than this is counted, not listed: a cell has hundreds. */
const TICK_LISTED_MS = 8
/** A span shorter than this is left out. */
const SPAN_LISTED_MS = 4

const round = (ms: number) => Number(ms.toFixed(1))

/**
 * A cell's task probe (milestone 15): its events with times from the window's start
 * (`windowStart`, performance.now()), negative before it, and every message summed per
 * worker, type and side of the window.
 */
export function summarizeProbe(
  events: readonly ProbeEvent[],
  overflow: number,
  windowStart: number,
): CellProbe {
  const sums = new Map<string, ProbeMessages>()
  for (const e of events) {
    if (e.kind !== 'message') continue
    const when = e.at < windowStart ? 'before' : 'window'
    const key = `${e.name}|${e.type ?? ''}|${when}`
    const at = round(e.at - windowStart)
    const was = sums.get(key)
    sums.set(key, {
      worker: e.name,
      type: e.type ?? '',
      when,
      count: (was?.count ?? 0) + 1,
      totalMs: round((was?.totalMs ?? 0) + e.ms),
      longestMs: Math.max(was?.longestMs ?? 0, round(e.ms)),
      longestAt: was === undefined || e.ms > was.longestMs ? at : was.longestAt,
    })
  }
  const listed = events.filter((e) =>
    e.kind === 'span' ? e.ms >= SPAN_LISTED_MS : e.name !== 'ticker' || e.ms >= TICK_LISTED_MS,
  )
  return {
    events: listed
      .map((e) => ({ ...e, at: round(e.at - windowStart), ms: round(e.ms) }))
      .sort((a, b) => a.at - b.at || a.depth - b.depth),
    messages: [...sums.values()].sort((a, b) => b.longestMs - a.longestMs),
    overflow,
  }
}
