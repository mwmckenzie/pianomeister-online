// @vitest-environment node
import 'fake-indexeddb/auto'

import { Dexie } from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'

import { BUNDLED_REPLACEMENTS } from '@/core/library/BUNDLED_REPLACEMENTS'
import { makeBookmark, makeRecord } from '@/core/testing/makePracticeData'

import { lastOpenedKey, PianoMeisterDb } from './PianoMeisterDb'

const [OLD, to] = Object.entries(BUNDLED_REPLACEMENTS.renamed)[0]!
const NEW = to.newId
const GONE = BUNDLED_REPLACEMENTS.dropped[0]!
const CANON = 'canon'

let name = ''
afterEach(async () => {
  await Dexie.delete(name)
})

/** A database at v10 (milestone 11.6), seeded with data on the old Minuet, Invention 1 and Canon. */
async function createV10(seed: (db: Dexie) => Promise<unknown>): Promise<void> {
  const v10 = new Dexie(name)
  v10.version(10).stores({
    uploads: 'songId, addedAt',
    songMeta: 'songId',
    meterOverrides: 'songId',
    handAssignments: '[profileId+songId], songId',
    appState: 'key',
    profiles: 'id',
    bookmarks: 'id, [profileId+songId], songId',
    sessions: 'id, profileId, [profileId+endedAt]',
    playRecords:
      'id, [profileId+songId], [profileId+bookmarkId], [profileId+startedAt], profileId, songId',
    looks: 'id, createdAt',
    playlists: 'id, profileId',
    handDetections: 'songId',
    stages: 'id, createdAt',
  })
  await seed(v10)
  v10.close()
}

const playlist = (entries: { songId: string; lookId: string | null }[]) => ({
  id: 'pl',
  profileId: 'p',
  name: 'Mine',
  lookId: null,
  stageId: null,
  entries,
  shuffle: false,
  repeat: 'off',
  createdAt: '',
  updatedAt: '',
  lastPlayedAt: null,
})

describe('PianoMeisterDb upgrade to v11 (milestone 12: the Minuet replaced, Invention 1 dropped)', () => {
  it('moves plays, bookmarks, playlists, edits and the last song; drops what described the old file', async () => {
    name = 'v11-move'
    await createV10(async (db) => {
      await db
        .table('playRecords')
        .bulkPut([
          makeRecord({ id: 'r1', profileId: 'p', songId: OLD, bookmarkId: `full:${OLD}` }),
          makeRecord({ id: 'r2', profileId: 'p', songId: OLD, bookmarkId: 'b1' }),
          makeRecord({ id: 'r3', profileId: 'p', songId: GONE, bookmarkId: `full:${GONE}` }),
          makeRecord({ id: 'r4', profileId: 'p', songId: CANON, bookmarkId: null }),
        ])
      await db
        .table('bookmarks')
        .bulkPut([
          makeBookmark({ id: 'b1', profileId: 'p', songId: OLD }),
          makeBookmark({ id: 'b2', profileId: 'p', songId: GONE }),
        ])
      await db.table('playlists').put(
        playlist([
          { songId: OLD, lookId: null },
          { songId: GONE, lookId: null },
          { songId: CANON, lookId: 'l' },
        ]),
      )
      await db.table('songMeta').bulkPut([
        { songId: OLD, edit: { title: 'My Minuet', composer: '', tags: [] } },
        { songId: GONE, edit: { title: 'My Invention', composer: '', tags: [] } },
      ])
      const meter = { timeSignature: { numerator: 3, denominator: 4 }, barOneStartTick: 0 }
      await db.table('meterOverrides').bulkPut([
        { songId: OLD, override: meter },
        { songId: GONE, override: meter },
      ])
      await db.table('handAssignments').bulkPut([
        { profileId: 'p', songId: OLD, hands: { right: [0], left: [1] } },
        { profileId: 'p', songId: CANON, hands: { right: [0], left: [1] } },
      ])
      await db.table('handDetections').bulkPut([{ songId: OLD }, { songId: CANON }])
      await db.table('appState').bulkPut([
        {
          key: lastOpenedKey('p'),
          value: JSON.stringify({ songId: OLD, bookmarkId: `full:${OLD}` }),
        },
        { key: lastOpenedKey('q'), value: JSON.stringify({ songId: GONE, bookmarkId: null }) },
        { key: lastOpenedKey('r'), value: JSON.stringify({ songId: CANON, bookmarkId: null }) },
      ])
    })

    const db = new PianoMeisterDb(name)
    const records = await db.playRecords.orderBy('id').toArray()
    expect(records.map((r) => [r.id, r.songId, r.bookmarkId])).toEqual([
      ['r1', NEW, `full:${NEW}`],
      ['r2', NEW, 'b1'],
      ['r3', GONE, `full:${GONE}`],
      ['r4', CANON, null],
    ])
    // Same bar count and meter: the bookmark moves without the check-bars mark.
    const bookmarks = await db.bookmarks.orderBy('id').toArray()
    expect(bookmarks.map((b) => [b.id, b.songId, b.checkBars])).toEqual([
      ['b1', NEW, undefined],
      ['b2', GONE, undefined],
    ])
    expect((await db.playlists.get('pl'))?.entries.map((e) => e.songId)).toEqual([NEW, GONE, CANON])
    expect(
      (await db.songMeta.orderBy('songId').toArray()).map((m) => [m.songId, m.edit.title]),
    ).toEqual(
      [
        [GONE, 'My Invention'],
        [NEW, 'My Minuet'],
      ].sort(),
    )
    expect((await db.meterOverrides.toCollection().primaryKeys()).sort()).toEqual([GONE])
    expect((await db.handAssignments.toArray()).map((a) => a.songId)).toEqual([CANON])
    expect(await db.handDetections.toCollection().primaryKeys()).toEqual([CANON])
    expect(JSON.parse((await db.appState.get(lastOpenedKey('p')))?.value ?? '')).toEqual({
      songId: NEW,
      bookmarkId: `full:${NEW}`,
    })
    expect(await db.appState.get(lastOpenedKey('q'))).toBeUndefined()
    expect(JSON.parse((await db.appState.get(lastOpenedKey('r')))?.value ?? '').songId).toBe(CANON)
    db.close()
  })

  it('leaves the old ids alone when they are uploads', async () => {
    name = 'v11-upload'
    await createV10(async (db) => {
      await db.table('uploads').bulkPut([{ songId: OLD }, { songId: GONE }])
      await db.table('bookmarks').put(makeBookmark({ id: 'b1', profileId: 'p', songId: OLD }))
      await db.table('appState').put({
        key: lastOpenedKey('p'),
        value: JSON.stringify({ songId: GONE, bookmarkId: null }),
      })
    })
    const db = new PianoMeisterDb(name)
    expect((await db.bookmarks.get('b1'))?.songId).toBe(OLD)
    expect(JSON.parse((await db.appState.get(lastOpenedKey('p')))?.value ?? '').songId).toBe(GONE)
    db.close()
  })
})
