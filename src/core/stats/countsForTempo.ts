import type { PlayRecord } from './PlayRecord'

/**
 * Whether a record's tempo counts as reached (milestone 18, decision E): recorded with the
 * keyboard, only with a time through that could be measured. Otherwise a loop played along with no note matched would
 * show its tempo as reached.
 */
export function countsForTempo(record: Pick<PlayRecord, 'keptLoops'>): boolean {
  return record.keptLoops === undefined || record.keptLoops > 0
}
