import type { ReportedTime } from '@/core/analysis/ReportedTime'

import { ANALYSIS_COLOURS as C } from './ANALYSIS_COLOURS'
import { inPhrases } from './inPhrases'
import type { KeyItem } from './KeyItem'

/** What the squares of the Sessions list stand for; only the kinds that are drawn. */
export function sessionsKey(cells: readonly ReportedTime[], phrases: boolean): readonly KeyItem[] {
  const measured: KeyItem = {
    shapes: [0.25, 0.6, 1].map((opacity) => ({
      form: 'block',
      colour: 'var(--secondary)',
      opacity,
    })),
    text: inPhrases('one loop: the brighter, the smaller its attack spread', phrases),
  }
  const not: KeyItem = { shapes: [{ form: 'outline', colour: C.earlier }], text: 'not measured' }
  return [
    ...(cells.some((c) => c.result === 'measured') ? [measured] : []),
    ...(cells.some((c) => c.result !== 'measured') ? [not] : []),
  ]
}
