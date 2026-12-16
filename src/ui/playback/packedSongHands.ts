import { packHands } from '@/core/play/packHands'

import type { LoadedSong } from './LoadedSong'

const packed = new WeakMap<LoadedSong, Uint8Array>()

/** The hand of each of the file's notes as the song is played now (packHands), for a take. */
export function packedSongHands(song: LoadedSong): Uint8Array {
  let bytes = packed.get(song)
  if (bytes === undefined) {
    const hands = new Map(song.notes.map((n) => [n.id, n.hand === 'right' ? 'R' : 'L']))
    bytes = packHands(song.song.notes.map((n) => hands.get(n.id) ?? '-').join(''))
    packed.set(song, bytes)
  }
  return bytes
}
