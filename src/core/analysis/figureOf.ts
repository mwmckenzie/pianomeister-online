import type { Figure } from './Figure'
import { quantile } from './quantile'

/** Null for no values. */
export function figureOf(values: readonly number[]): Figure | null {
  if (values.length === 0) return null
  return {
    middle: quantile(values, 0.5),
    spread: (quantile(values, 0.75) - quantile(values, 0.25)) / 2,
    count: values.length,
  }
}
