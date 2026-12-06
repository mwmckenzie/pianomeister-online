import { defineStore } from 'pinia'
import { ref } from 'vue'

import { parseSongMemories } from '@/core/practice/parseSongMemories'
import type { SongMemory } from '@/core/practice/SongMemory'
import type { LoopRange } from '@/core/transport/LoopRange'

import { useProfileStore } from './profileStore'

const STORAGE_KEY = 'pianomeister.songMemory'

function read(): ReturnType<typeof parseSongMemories> {
  try {
    return parseSongMemories(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'))
  } catch {
    return {}
  }
}

/**
 * The right column's toggles' memory, per profile and song, kept across reloads (milestone 11
 * Phase 1d fix): the last practice tempo other than 100%, and the last loop range that was on.
 * Small: two numbers and a range per song practised.
 */
export const useSongMemoryStore = defineStore('songMemory', () => {
  const profiles = useProfileStore()
  const memories = ref(read())

  function forSong(songId: string): SongMemory {
    return memories.value[profiles.activeId]?.[songId] ?? {}
  }

  function remember(songId: string, change: { tempo: number } | { loop: LoopRange }): void {
    const profile = profiles.activeId
    const songs = memories.value[profile] ?? {}
    const before = songs[songId] ?? {}
    const after = { ...before, ...change }
    if (JSON.stringify(after) === JSON.stringify(before)) return
    memories.value = { ...memories.value, [profile]: { ...songs, [songId]: after } }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memories.value))
    } catch {
      // Storage full or blocked: the memory still holds for this visit.
    }
  }

  return { forSong, remember }
})
