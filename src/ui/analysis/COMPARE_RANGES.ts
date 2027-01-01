import type { CompareRange } from '@/core/analysis/CompareRange'

/** What the comparison can reach back to, as the filter offers it and as a sentence says it. */
export const COMPARE_RANGES: readonly {
  readonly value: CompareRange
  readonly label: string
  readonly text: string
}[] = [
  { value: 'none', label: 'Nothing', text: 'nothing' },
  { value: 'd7', label: '7 days', text: 'the 7 days before' },
  { value: 'd30', label: '30 days', text: 'the 30 days before' },
  { value: 'd90', label: '90 days', text: 'the 90 days before' },
  { value: 'all', label: 'All earlier', text: 'all earlier sessions' },
]
