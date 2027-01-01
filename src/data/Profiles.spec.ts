// @vitest-environment node
import 'fake-indexeddb/auto'

import { Dexie } from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { makePracticeData } from '@/core/testing/makePracticeData'
import { makeTake } from '@/core/testing/makeTake'

import { Bookmarks } from './Bookmarks'
import { PianoMeisterDb } from './PianoMeisterDb'
import { PlayLog } from './PlayLog'
import { Profiles } from './Profiles'
import { Takes } from './Takes'

let db: PianoMeisterDb
let profiles: Profiles
let count = 0

beforeEach(() => {
  db = new PianoMeisterDb(`profiles-${count++}`)
  let n = 0
  profiles = new Profiles(db, () => `p${++n}`)
})

afterEach(async () => {
  db.close()
  await Dexie.delete(db.name)
})

async function seed(profileId: string, prefix: string): Promise<void> {
  const data = makePracticeData({ profileId, prefix, bookmarks: 2 })
  await db.bookmarks.bulkPut([...data.bookmarks])
  await db.sessions.bulkPut([...data.sessions])
  await db.playRecords.bulkPut([...data.playRecords])
  await db.takes.put(makeTake({ id: `${prefix}r1`, profileId }))
  await db.takeAnalyses.put({
    takeId: `${prefix}r1`,
    profileId,
    songId: 'song',
    key: 'k',
    times: [],
    loops: [],
  })
  await db.handAssignments.bulkPut([...data.handAssignments])
  await db.appState.put({ key: `lastOpened:${profileId}`, value: '{}' })
}

describe('Profiles', () => {
  it('starts with "Me", active', async () => {
    expect((await profiles.list()).map((p) => p.name)).toEqual(['Me'])
    expect(await profiles.activeId()).toBe('default')
  })

  it('creates, renames, recolours and switches', async () => {
    const anna = await profiles.create('  Anna ', '#FFB38A', 10)
    await profiles.update(anna.id, { name: 'Anna B', color: '#D3A6FF' })
    await profiles.setActive(anna.id)
    expect(await profiles.list()).toEqual([
      expect.objectContaining({ id: 'default' }),
      { id: 'p1', name: 'Anna B', color: '#D3A6FF', createdAt: 10 },
    ])
    expect(await profiles.activeId()).toBe('p1')
  })

  it('deletes a profile with everything that belongs to it, and nothing else', async () => {
    const anna = await profiles.create('Anna', '#FFB38A')
    await seed('default', 'M')
    await seed(anna.id, 'A')
    await profiles.setActive(anna.id)
    await profiles.delete(anna.id)
    expect((await profiles.list()).map((p) => p.id)).toEqual(['default'])
    expect(await profiles.activeId()).toBe('default')
    const tables = [
      db.bookmarks,
      db.sessions,
      db.playRecords,
      db.handAssignments,
      db.takes,
      db.takeAnalyses,
    ]
    for (const table of tables) {
      const rows: { profileId: string }[] = await table.toArray()
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.every((r) => r.profileId === 'default')).toBe(true)
    }
    expect(await db.appState.get(`lastOpened:${anna.id}`)).toBeUndefined()
    expect(await db.appState.get('lastOpened:default')).toBeDefined()
  })

  it("won't delete the last profile", async () => {
    await expect(profiles.delete('default')).rejects.toThrow(/last profile/)
    expect(await profiles.list()).toHaveLength(1)
  })
})

describe('Bookmarks and PlayLog', () => {
  it('lists a profile bookmarks and puts, deletes and restores them', async () => {
    const bookmarks = new Bookmarks(db)
    await seed('default', 'M')
    await seed('p2', 'A')
    const mine = await bookmarks.forProfile('default')
    expect(mine.map((b) => b.id)).toEqual(['Mb1', 'Mb2'])
    const [first] = mine
    await bookmarks.delete('Mb1')
    expect((await bookmarks.forProfile('default')).map((b) => b.id)).toEqual(['Mb2'])
    if (first) await bookmarks.put(first)
    expect((await bookmarks.forProfile('default')).map((b) => b.id)).toEqual(['Mb1', 'Mb2'])
  })

  it('stores recorder writes as upserts and finds the last session', async () => {
    const log = new PlayLog(db)
    const session = { id: 's1', profileId: 'default', startedAt: 0, endedAt: 10 }
    const record = {
      id: 'r1',
      profileId: 'default',
      sessionId: 's1',
      songId: 'song',
      bookmarkId: 'full:song',
      startedAt: 0,
      playedMs: 10,
      plays: 0,
    }
    const take = makeTake({ id: 'r1' })
    await log.write({ record, session }, [take])
    expect(await new Takes(db).countForSong('default', 'song')).toBe(1)
    expect(await new Takes(db).countForSong('default', 'another')).toBe(0)
    await db.takes.bulkPut([
      makeTake({ id: 'r2' }),
      makeTake({ id: 'r3', songId: 'another' }),
      makeTake({ id: 'r4', songId: 'theirs', profileId: 'defaulu' }),
    ])
    expect(await new Takes(db).songIds('default')).toEqual(['another', 'song'])
    await db.takes.bulkDelete(['r2', 'r3', 'r4'])
    expect((await db.takes.get('r1'))?.input).toEqual(take.input)
    await log.write({ record: { ...record, playedMs: 40 }, session: { ...session, endedAt: 40 } })
    await log.write({
      record: { ...record, id: 'r2', sessionId: 's2' },
      session: { id: 's2', profileId: 'default', startedAt: 1000, endedAt: 2000 },
    })
    expect((await log.records('default')).map((r) => [r.id, r.playedMs])).toEqual([
      ['r1', 40],
      ['r2', 10],
    ])
    expect((await log.lastSession('default'))?.id).toBe('s2')
    expect(await log.lastSession('nobody')).toBeNull()
  })
})
