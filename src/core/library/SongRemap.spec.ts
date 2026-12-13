// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { makeBookmark, makeRecord } from '../testing/makePracticeData'
import { BUNDLED_REPLACEMENTS } from './BUNDLED_REPLACEMENTS'
import { SongRemap } from './SongRemap'

const replacements = {
  renamed: {
    old: { newId: 'new', sameBars: true },
    moved: { newId: 'moved-new', sameBars: false },
  },
  dropped: ['gone'],
}
const remap = new SongRemap(replacements)

describe('SongRemap', () => {
  it('maps a replaced song to its new id, and leaves other ids', () => {
    expect(remap.id('old')).toBe('new')
    expect(remap.id('gone')).toBe('gone')
    expect(remap.id('other')).toBe('other')
    expect(remap.setupId('full:old')).toBe('full:new')
    expect(remap.setupId('bookmark-1')).toBe('bookmark-1')
    expect(remap.setupId(null)).toBeNull()
  })

  it('moves plays with their Full song setup; a dropped song’s plays stay', () => {
    const play = makeRecord({ id: 'r', profileId: 'p', songId: 'old', bookmarkId: 'full:old' })
    expect(remap.playRecord(play)).toMatchObject({ songId: 'new', bookmarkId: 'full:new' })
    const byBookmark = makeRecord({ id: 'r', profileId: 'p', songId: 'old', bookmarkId: 'b1' })
    expect(remap.playRecord(byBookmark)).toMatchObject({ songId: 'new', bookmarkId: 'b1' })
    const dropped = makeRecord({ id: 'r', profileId: 'p', songId: 'gone', bookmarkId: 'full:gone' })
    expect(remap.playRecord(dropped)).toBe(dropped)
  })

  it('moves bookmarks, marking "check the bars" only where the bars changed', () => {
    const same = remap.bookmark(makeBookmark({ id: 'a', profileId: 'p', songId: 'old' }))
    expect(same.songId).toBe('new')
    expect(same).not.toHaveProperty('checkBars')
    const changed = remap.bookmark(makeBookmark({ id: 'b', profileId: 'p', songId: 'moved' }))
    expect(changed).toMatchObject({ songId: 'moved-new', checkBars: true })
    const gone = makeBookmark({ id: 'c', profileId: 'p', songId: 'gone' })
    expect(remap.bookmark(gone)).toBe(gone)
  })

  it('moves playlist entries; a dropped song’s entry stays as a missing song', () => {
    const entries = [
      { songId: 'old', lookId: null },
      { songId: 'gone', lookId: 'l' },
      { songId: 'old', lookId: 'k' },
    ]
    expect(remap.entries(entries)).toEqual([
      { songId: 'new', lookId: null },
      { songId: 'gone', lookId: 'l' },
      { songId: 'new', lookId: 'k' },
    ])
  })

  it('moves metadata edits, keeping the new song’s own', () => {
    expect(remap.moved({ old: 'mine', gone: 'kept', x: 'x' })).toEqual({
      new: 'mine',
      gone: 'kept',
      x: 'x',
    })
    expect(remap.moved({ old: 'mine', new: 'newer' })).toEqual({ new: 'newer' })
  })

  it('drops what describes the old file: hands, detections, meter overrides', () => {
    expect(remap.keepsFileData('old')).toBe(false)
    expect(remap.keepsFileData('gone')).toBe(true)
    expect(remap.keepsFileData('other')).toBe(true)
  })

  it('moves the last opened song, and forgets a dropped one', () => {
    expect(remap.lastOpened({ songId: 'old', bookmarkId: 'full:old' })).toEqual({
      songId: 'new',
      bookmarkId: 'full:new',
    })
    expect(remap.lastOpened({ songId: 'gone', bookmarkId: null })).toBeNull()
    const other = { songId: 'other', bookmarkId: 'b' }
    expect(remap.lastOpened(other)).toBe(other)
  })

  it('moves song memory per profile, and forgets a dropped song’s', () => {
    expect(remap.songMemories({ p: { old: 1, gone: 2, x: 3 }, q: { gone: 4 } })).toEqual({
      p: { new: 1, x: 3 },
      q: {},
    })
  })

  it('leaves an id alone when it is an upload (the old file uploaded)', () => {
    const uploaded = new SongRemap(replacements, new Set(['old', 'gone']))
    expect(uploaded.id('old')).toBe('old')
    expect(uploaded.isDropped('gone')).toBe(false)
    expect(uploaded.keepsFileData('old')).toBe(true)
    expect(new SongRemap({ renamed: {}, dropped: [] }).empty).toBe(true)
  })

  it('names milestone 12’s Minuet (same bars) and Invention 1', () => {
    const m12 = new SongRemap(BUNDLED_REPLACEMENTS)
    expect(Object.values(BUNDLED_REPLACEMENTS.renamed)).toEqual([
      { newId: '3e7aa35de192757a7eed2c5ad2e6bbaa7d5a78da774d87cebe92cdc4d233da9a', sameBars: true },
    ])
    expect(m12.isDropped('6fec24e88f82fd8c2aea348ac027c3baccf2cb18bc24b362176facc3d6410b9d')).toBe(
      true,
    )
  })
})
