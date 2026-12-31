import type { KeyItem } from './KeyItem'

/** What every chart says of itself: one sentence, a key, and which way is better where one is. */
export interface ChartWords {
  readonly what: string
  readonly key: readonly KeyItem[]
  readonly better?: string
}
