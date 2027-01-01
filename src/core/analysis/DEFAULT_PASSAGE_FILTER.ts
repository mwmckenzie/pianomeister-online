import type { PassageFilter } from './PassageFilter'

/** What a passage's page opens on, each time. */
export const DEFAULT_PASSAGE_FILTER: PassageFilter = {
  primaryAt: null,
  tempoPercent: null,
  range: 'd30',
}
