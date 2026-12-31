import { ENOUGH } from '@/core/analysis/ENOUGH'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { sessionName } from './sessionName'

/**
 * Why the figures go by an older session than the last one: "20 Dec isn't compared: 2 loops
 * measured, and a session needs 3." Null if they go by the last.
 */
export function leftOut(
  report: Pick<PassageReport, 'sessions' | 'compare' | 'phrases'>,
): string | null {
  const { sessions, compare, phrases } = report
  const since = sessions.slice(compare.last === null ? 0 : compare.last + 1)
  const [first] = since
  if (first === undefined) return null
  const word = (n: number) => `${n} ${phrases ? 'phrase' : 'loop'}${n === 1 ? '' : 's'}`
  const needs = `a session needs ${ENOUGH.loops}`
  if (compare.last === null)
    return `No session to go by yet: ${needs} measured ${word(2).slice(2)}.`
  if (since.length > 1) {
    return `The ${since.length} sessions since aren't compared: ${needs} measured ${word(2).slice(2)}.`
  }
  return `${sessionName(first.at, sessions)} isn't compared: ${word(first.kept)} measured, and ${needs}.`
}
