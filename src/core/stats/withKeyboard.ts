import type { PlayRecord } from './PlayRecord'

/** Played with the MIDI keyboard connected (milestone 18): Stats marks it apart. */
export function withKeyboard(record: Pick<PlayRecord, 'practising'>): boolean {
  return record.practising !== undefined
}
