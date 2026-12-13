import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { BUNDLED_REPLACEMENTS } from '@/core/library/BUNDLED_REPLACEMENTS'

import { useSongMemoryStore } from './songMemoryStore'

const KEY = 'pianomeister.songMemory'
const [OLD, to] = Object.entries(BUNDLED_REPLACEMENTS.renamed)[0]!
const GONE = BUNDLED_REPLACEMENTS.dropped[0]!

describe('songMemoryStore', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('moves the replaced Minuet’s memory to the new one and forgets Invention 1’s, once', () => {
    const loop = { startBar: 3, endBar: 6 }
    localStorage.setItem(
      KEY,
      JSON.stringify({
        default: { [OLD]: { tempo: 80, loop }, [GONE]: { tempo: 70 }, other: { tempo: 90 } },
      }),
    )
    const store = useSongMemoryStore()
    expect(store.forSong(to.newId)).toEqual({ tempo: 80, loop })
    expect(store.forSong(OLD)).toEqual({})
    expect(store.forSong('other')).toEqual({ tempo: 90 })
    expect(JSON.parse(localStorage.getItem(KEY) ?? '')).toEqual({
      default: { [to.newId]: { tempo: 80, loop }, other: { tempo: 90 } },
    })
  })
})
