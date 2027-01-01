import 'fake-indexeddb/auto'

import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'

import type { Take } from '@/core/play/Take'
import type { PlayRecord } from '@/core/stats/PlayRecord'
import { makeTake } from '@/core/testing/makeTake'
import type { StoredAnalysis } from '@/data/StoredAnalysis'

import { appDatabase } from './appDatabase'
import { useStatsStore } from './statsStore'

const record = (id: string, songId: string, more: Partial<PlayRecord> = {}): PlayRecord => ({
  id,
  profileId: 'default',
  sessionId: 's',
  songId,
  bookmarkId: null,
  startedAt: 1,
  playedMs: 1000,
  plays: 1,
  practising: 'both',
  keptLoops: 0,
  ...more,
})
const analysis = (takeId: string, loops: number) =>
  ({
    takeId,
    profileId: 'default',
    songId: 'x',
    key: 'k',
    times: [],
    loops: Array.from({ length: loops }, () => ({})),
  }) as unknown as StoredAnalysis

beforeEach(async () => {
  setActivePinia(createPinia())
  const db = appDatabase()
  await Promise.all([db.playRecords.clear(), db.takes.clear(), db.takeAnalyses.clear()])
})

it('asks again only for practice that was never counted', async () => {
  const db = appDatabase()
  const { keptLoops: _, ...unrecorded } = record('e', 'not recorded')
  await db.playRecords.bulkPut([
    record('a', 'never analysed'),
    record('b', 'never analysed'),
    record('c', 'count not stored'),
    record('d', 'nothing measured'),
    unrecorded,
    record('f', 'counted', { keptLoops: 2 }),
    record('g', 'another profile', { profileId: 'other' }),
  ])
  await db.takeAnalyses.bulkPut([analysis('c', 3), analysis('d', 0)])
  expect([...(await useStatsStore().songsToCount())].sort()).toEqual([
    'count not stored',
    'never analysed',
  ])
})

it('counts a take again that got a note after it was analysed', async () => {
  const db = appDatabase()
  const stats = useStatsStore()
  const take = makeTake({ id: 'a' })
  await db.playRecords.put(record('a', 'song'))
  await db.takes.put(take)
  await db.takeAnalyses.bulkPut([analysis('a', 0), analysis('other', 0)])
  await stats.refresh()
  expect(await stats.songsToCount()).toEqual([])
  const longer = { ...take, noteCount: take.noteCount + 1 }
  await stats.recordTakes([longer])
  expect(await stats.songsToCount()).toEqual(['song'])
  expect(await db.takeAnalyses.toCollection().primaryKeys()).toEqual(['other'])
  // Only the stored analysis goes: the take is there, with its new note, and so is its record.
  const plain = (t: Take) => ({ ...t, hands: [...(t.hands ?? [])], input: [...t.input] })
  expect((await db.takes.toArray()).map(plain)).toEqual([plain(longer)])
  expect(await db.playRecords.get('a')).toEqual(record('a', 'song'))
})
