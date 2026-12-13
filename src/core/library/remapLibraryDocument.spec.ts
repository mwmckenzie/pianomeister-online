// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { makeBookmark, makeRecord } from '../testing/makePracticeData'
import type { LibraryDocument } from './LibraryDocument'
import { remapLibraryDocument } from './remapLibraryDocument'
import { SongRemap } from './SongRemap'

const remap = new SongRemap({
  renamed: { old: { newId: 'new', sameBars: false } },
  dropped: ['gone'],
})
const meter = { timeSignature: { numerator: 3, denominator: 4 }, barOneStartTick: 0 }

const document: LibraryDocument = {
  format: 'pianomeister-library',
  version: '1.7',
  exportedAt: '',
  uploads: [],
  meta: { old: { title: 'Mine', composer: '', tags: [] } },
  meterOverrides: { old: meter, gone: meter },
  practice: {
    profiles: [],
    bookmarks: [makeBookmark({ id: 'b', profileId: 'p', songId: 'old' })],
    handAssignments: [
      { profileId: 'p', songId: 'old', hands: { right: [0], left: [1] } },
      { profileId: 'p', songId: 'gone', hands: { right: [0], left: [1] } },
    ],
    sessions: [],
    playRecords: [makeRecord({ id: 'r', profileId: 'p', songId: 'old', bookmarkId: 'full:old' })],
    playlists: [
      {
        id: 'pl',
        profileId: 'p',
        name: 'x',
        lookId: null,
        stageId: null,
        entries: [{ songId: 'old', lookId: null }],
        shuffle: false,
        repeat: 'off',
        createdAt: '',
        updatedAt: '',
        lastPlayedAt: null,
      },
    ],
  },
}

describe('remapLibraryDocument', () => {
  it('reads a backup from before milestone 12 as the upgrade moved the database', () => {
    const out = remapLibraryDocument(document, remap)
    expect(out.meta).toEqual({ new: { title: 'Mine', composer: '', tags: [] } })
    expect(out.meterOverrides).toEqual({ gone: meter })
    expect(out.practice?.bookmarks[0]).toMatchObject({ songId: 'new', checkBars: true })
    expect(out.practice?.handAssignments.map((a) => a.songId)).toEqual(['gone'])
    expect(out.practice?.playRecords[0]).toMatchObject({ songId: 'new', bookmarkId: 'full:new' })
    expect(out.practice?.playlists?.[0]?.entries).toEqual([{ songId: 'new', lookId: null }])
  })

  it('returns a document with nothing to move as it is', () => {
    const none = new SongRemap({ renamed: {}, dropped: [] })
    expect(remapLibraryDocument(document, none)).toBe(document)
    const plain = { ...document, practice: undefined }
    expect(remapLibraryDocument(plain, remap).practice).toBeUndefined()
  })
})
