import type { PlayRecord } from '../stats/PlayRecord'
import type { Passage } from './Passage'
import { passageKey } from './passageKey'
import { passageOf } from './passageOf'

/** A passage with its play records, oldest first. */
export interface PractisedPassage {
  readonly key: string
  readonly passage: Passage
  readonly records: readonly PlayRecord[]
  readonly playedMs: number
  /** When it was last played, epoch ms. */
  readonly lastAt: number
}

/** The records by passage, the most recently practised first. */
export function groupPassages(records: readonly PlayRecord[]): readonly PractisedPassage[] {
  const groups = new Map<string, { readonly passage: Passage; readonly records: PlayRecord[] }>()
  for (const record of records) {
    const passage = passageOf(record)
    if (passage === null) continue
    const key = passageKey(passage)
    const group = groups.get(key)
    if (group === undefined) groups.set(key, { passage, records: [record] })
    else group.records.push(record)
  }
  return [...groups]
    .map(([key, { passage, records: own }]) => ({
      key,
      passage,
      records: own.sort((a, b) => a.startedAt - b.startedAt),
      playedMs: own.reduce((sum, r) => sum + r.playedMs, 0),
      lastAt: Math.max(...own.map((r) => r.startedAt + r.playedMs)),
    }))
    .sort((a, b) => b.lastAt - a.lastAt)
}
