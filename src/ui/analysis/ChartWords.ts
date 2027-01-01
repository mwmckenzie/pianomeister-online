import type { KeyItem } from './KeyItem'

/** What every chart says of itself: one sentence, a key, and how to read its marks. */
export interface ChartWords {
  readonly what: string
  readonly key: readonly KeyItem[]
  readonly note?: string
}
