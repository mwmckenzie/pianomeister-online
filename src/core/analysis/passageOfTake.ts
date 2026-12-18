import type { Passage } from './Passage'
import type { PassageTake } from './PassageTake'

/** A take's passage: recorded with the keyboard, so the hands are those the player practised. */
export function passageOfTake({ songId, loop, practising }: PassageTake): Passage {
  return { songId, loop, hands: practising ?? 'both' }
}
