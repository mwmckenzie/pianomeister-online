import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Look } from '@/core/looks/Look'
import type { Take } from '@/core/play/Take'
import type { Playlist } from '@/core/playlists/Playlist'
import type { Bookmark } from '@/core/practice/Bookmark'
import type { Stage } from '@/core/stages/Stage'

import { Bookmarks } from './Bookmarks'
import { Looks } from './Looks'
import { PianoMeisterDb } from './PianoMeisterDb'
import { Playlists } from './Playlists'
import { Stages } from './Stages'
import { writeAtOnce } from './writeAtOnce'

const bookmark: Bookmark = {
  id: 'b',
  profileId: 'p',
  songId: 's',
  name: 'Middle',
  autoName: false,
  config: {
    tempoPercent: 100,
    loop: { startBar: 9, endBar: 16 },
    handAudio: { right: 'on', left: 'on' },
    preRollBeats: 0,
    preRollMode: 'muted',
    metronomeMode: 'off',
  },
  createdAt: 1,
  updatedAt: 1,
}

describe('writeAtOnce', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('has committed an edit before it returns, so a reload right after keeps it', async () => {
    const db = new PianoMeisterDb(`at-once-${crypto.randomUUID()}`)
    await db.open()
    const commit = vi.spyOn(IDBTransaction.prototype, 'commit')
    const written = new Bookmarks(db).put(bookmark)
    expect(commit).toHaveBeenCalledTimes(1)
    // The page goes: nothing it still meant to do happens.
    db.close()
    await written
    await db.open()
    expect(await db.bookmarks.get('b')).toEqual(bookmark)
    db.close()
  })

  it('does the same for a look, a stage and a playlist', async () => {
    const db = new PianoMeisterDb(`others-${crypto.randomUUID()}`)
    await db.open()
    const commit = vi.spyOn(IDBTransaction.prototype, 'commit')
    const writes = [
      new Looks(db).put({ id: 'l' } as Look),
      new Stages(db).put({ id: 's' } as Stage),
      new Playlists(db, 'p').put({ id: 'p' } as Playlist),
      new Looks(db).delete('l'),
      new Stages(db).delete('s'),
    ]
    expect(commit).toHaveBeenCalledTimes(writes.length)
    await Promise.all(writes)
    expect([await db.looks.count(), await db.stages.count()]).toEqual([0, 0])
    db.close()
  })

  it('finishes at the next start what a page that went away never got stored', async () => {
    const name = `cut-off-${crypto.randomUUID()}`
    const before = new PianoMeisterDb(name)
    await before.open()
    await before.looks.put({ id: 'gone' } as Look)
    // The browser drops what it hasn't begun when the page goes: nothing is stored, no answer.
    vi.spyOn(before, 'backendDB').mockReturnValue({
      transaction: () => ({
        objectStore: () => ({ put: () => undefined, delete: () => undefined }),
        commit: () => undefined,
      }),
    } as unknown as IDBDatabase)
    const take = { id: 't', input: new Uint8Array([1, 200, 255]) } as unknown as Take
    void writeAtOnce(before, [
      { table: before.bookmarks, put: bookmark },
      { table: before.takes, put: take },
    ])
    void writeAtOnce(before, [{ table: before.bookmarks, put: { ...bookmark, name: 'Later' } }])
    void writeAtOnce(before, [{ table: before.looks, delete: 'gone' }])
    vi.restoreAllMocks()
    before.close()

    const after = new PianoMeisterDb(name)
    expect(await after.bookmarks.get('b')).toEqual({ ...bookmark, name: 'Later' })
    expect(await after.looks.count()).toBe(0)
    expect([...((await after.takes.get('t'))?.input ?? [])]).toEqual([1, 200, 255])
    // Once only.
    expect(localStorage.getItem('pianomeister.unsaved')).toBeNull()
    after.close()
  })

  it('leaves nothing to finish once a write is stored, or refused', async () => {
    const db = new PianoMeisterDb(`answered-${crypto.randomUUID()}`)
    await db.open()
    const writing = new Bookmarks(db).put(bookmark)
    expect(localStorage.getItem('pianomeister.unsaved')).not.toBeNull()
    await writing
    expect(localStorage.getItem('pianomeister.unsaved')).toBeNull()
    const { id: _, ...noId } = bookmark
    await new Bookmarks(db).put(noId as Bookmark).catch(() => undefined)
    expect(localStorage.getItem('pianomeister.unsaved')).toBeNull()
    db.close()
  })

  it('writes as usual while the database is still opening', async () => {
    const db = new PianoMeisterDb(`opening-${crypto.randomUUID()}`)
    await new Bookmarks(db).put(bookmark)
    expect(await db.bookmarks.get('b')).toEqual(bookmark)
    db.close()
  })

  it('fails when the row cannot be stored', async () => {
    const db = new PianoMeisterDb(`bad-${crypto.randomUUID()}`)
    await db.open()
    const { id: _, ...noId } = bookmark
    await expect(new Bookmarks(db).put(noId as Bookmark)).rejects.toThrow(/Data provided/)
    db.close()
  })
})
