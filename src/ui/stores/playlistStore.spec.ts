import 'fake-indexeddb/auto'

import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { newPlaylist } from '@/core/playlists/newPlaylist'
import { Playlists } from '@/data/Playlists'

import { usePlaylistActions } from '../playlists/usePlaylistActions'
import { appDatabase } from './appDatabase'
import { usePlaylistStore } from './playlistStore'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn<() => void>() }) }))

beforeEach(async () => {
  setActivePinia(createPinia())
  await appDatabase().playlists.clear()
})

describe('playlist store', () => {
  it('keeps every song of several added faster than they are written', async () => {
    const store = usePlaylistStore()
    const actions = usePlaylistActions()
    const { id, profileId } = await actions.create([], 'Quick')
    await Promise.all(['a', 'b', 'c'].map((song) => actions.addSong(id, song, false)))
    const songs = (list: readonly { entries: readonly { songId: string }[] }[]) =>
      list.map((p) => p.entries.map((e) => e.songId))
    expect(songs(store.playlists)).toEqual([['a', 'b', 'c']])
    expect(songs(await new Playlists(appDatabase(), profileId).list())).toEqual([['a', 'b', 'c']])
  })

  it('shows what is stored again when a write fails', async () => {
    const store = usePlaylistStore()
    const playlist = newPlaylist('default', 'Kept', [], 'p', '2026-01-01T00:00:00.000Z', ['a'])
    await store.save(playlist)
    vi.spyOn(Playlists.prototype, 'put').mockRejectedValueOnce(new Error('full'))
    await expect(store.save({ ...playlist, name: 'Not kept' })).rejects.toThrow('full')
    expect(store.playlists.map((p) => p.name)).toEqual(['Kept'])
  })
})
