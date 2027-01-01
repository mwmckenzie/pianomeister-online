import type { CompareRange } from '@/core/analysis/CompareRange'

import { COMPARE_RANGES } from './COMPARE_RANGES'

/** "the 30 days before", "all earlier sessions". */
export function compareRangeText(range: CompareRange): string {
  return COMPARE_RANGES.find((r) => r.value === range)?.text ?? ''
}
