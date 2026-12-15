import type { ProbeEvent } from '../probe/ProbeEvent'
import type { TaskAttribution } from './BenchResult'

/** Spans shorter than this are left out of an attribution. */
const SPAN_MS = 1
const SPANS_KEPT = 5

const round = (ms: number) => Number(ms.toFixed(1))

/**
 * What ran in a long frame (milestone 15): the probe's worker messages and spans that started
 * inside it (`start`, performance.now(), for `ms`), with its scripts as the browser gave them.
 * Times from the window's start (`windowStart`). Pure.
 */
export function attributeTask(
  task: {
    readonly start: number
    readonly ms: number
    readonly scripts: readonly { readonly name: string; readonly ms: number }[]
  },
  events: readonly ProbeEvent[],
  windowStart: number,
): TaskAttribution {
  const end = task.start + task.ms
  const inside = events.filter((e) => e.at >= task.start && e.at < end)
  return {
    at: round(task.start - windowStart),
    ms: round(task.ms),
    scripts: task.scripts,
    messages: inside
      .filter((e) => e.kind === 'message' && e.name !== 'ticker')
      .map((e) => ({
        worker: e.name,
        type: e.type ?? '',
        ms: round(e.ms),
        ...(e.workerMs === undefined ? {} : { workerMs: e.workerMs }),
      })),
    spans: inside
      .filter((e) => e.kind === 'span' && e.ms >= SPAN_MS)
      .sort((a, b) => b.ms - a.ms)
      .slice(0, SPANS_KEPT)
      .map((e) => ({ name: e.name, ms: round(e.ms) })),
  }
}
