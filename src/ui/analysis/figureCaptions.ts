import { ENOUGH } from '@/core/analysis/ENOUGH'
import type { Lens } from '@/core/analysis/Lens'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { compareRangeText } from './compareRangeText'
import { dayTime } from './dayTime'
import { timesThrough } from './timesThrough'

/** What each of the two figures above the chart is of, or why there is none. */
export function figureCaptions(
  lens: Lens,
  report: Pick<PassageReport, 'sessions' | 'filter' | 'primary' | 'before' | 'phrases'>,
): { readonly primary: string; readonly before: string } {
  const { sessions, filter, phrases } = report
  const { range } = filter
  const at = dayTime(sessions[filter.primary]?.at ?? 0)
  const notCompared = 'Not compared: choose a time range below'
  if (filter.tempoPercent === null) {
    return { primary: `Nothing to measure in ${at}`, before: range === 'none' ? notCompared : '' }
  }
  const tempo = `${Math.round(filter.tempoPercent)}%`
  return {
    primary: `${at} at ${tempo} · ${timesThrough(report.primary.loops, phrases, 'measured')}`,
    before: range === 'none' ? notCompared : beforeText(),
  }

  function beforeText(): string {
    const { loops, values } = report.before
    if (loops === 0) {
      const where = range === 'all' ? '' : ` in ${compareRangeText(range)}`
      return `No earlier ${timesThrough(0, phrases).slice(2)} at ${tempo}${where}`
    }
    const text = `Earlier at ${tempo}, ${compareRangeText(range)} · ${timesThrough(loops, phrases)}`
    if (loops < ENOUGH.loops) return `${text}: a figure needs ${ENOUGH.loops}`
    const own = report.primary.values.attackSpread
    if (lens !== 'attack' || own === null || values.attackSpread === null) return text
    // Between the figures as they're written, so that the three agree.
    const more = written(values.attackSpread) - written(own)
    const size = Number(Math.abs(more).toFixed(1))
    return size === 0
      ? `${text} · the same as this session`
      : `${text} · ${size} ms ${more > 0 ? 'higher' : 'lower'} than this session`
  }
}

/** A figure as measureText rounds it. */
const written = (value: number) => (value < 10 ? Number(value.toFixed(1)) : Math.round(value))
