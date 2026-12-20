import { songKeys } from '@/core/play/songKeys'
import type { SongKey } from '@/core/play/SongKey'

import type { LoadedSong } from './LoadedSong'

const known = new WeakMap<LoadedSong, readonly SongKey[]>()

/** A loaded song's notes as matching needs them, worked out once. */
export function keysOfSong(song: LoadedSong): readonly SongKey[] {
  let keys = known.get(song)
  if (keys === undefined) {
    keys = songKeys(song.notes, song.barMap, song.tempoMap)
    known.set(song, keys)
  }
  return keys
}
