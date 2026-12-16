import type { YouPlay } from './YouPlay'

/**
 * The hands a press is matched against: those the player plays, or both with You play at None,
 * where either hand may be played along.
 */
export function judgedHands(youPlay: YouPlay): Exclude<YouPlay, 'none'> {
  return youPlay === 'none' ? 'both' : youPlay
}
