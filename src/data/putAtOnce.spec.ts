import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Look } from '@/core/looks/Look'
import type { Playlist } from '@/core/playlists/Playlist'
import type { Bookmark } from '@/core/practice/Bookmark'
import type { Stage } from '@/core/stages/Stage'

import { Bookmarks } from './Bookmarks'
import { Looks } from './Looks'
import { PianoMeisterDb } from './PianoMeisterDb'
import { Playlists } from './Playlists'
import { Stages } from './Stages'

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

describe('putAtOnce', () => {
  afterEach(() => vi.restoreAllMocks())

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
    ]
    expect(commit).toHaveBeenCalledTimes(writes.length)
    await Promise.all(writes)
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
    await expect(new Bookmarks(db).put(noId as Bookmark)).rejects.toThrow()
    db.close()
  })
})
