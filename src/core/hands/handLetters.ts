import type { Song } from '../song/Song'
import type { HandOf } from './HandOf'

/** Each note's hand as a letter (R, L, or - for a hidden one), as packHands has them. */
export function handLetters(song: Pick<Song, 'notes'>, handOf: HandOf): string {
  return song.notes.map((n) => ({ right: 'R', left: 'L', none: '-' })[handOf(n) ?? 'none']).join('')
}
