import type { PractisedHands } from '../play/PractisedHands'
import type { PlayRecord } from '../stats/PlayRecord'
import type { Passage } from './Passage'

type Setup = Pick<PlayRecord, 'songId' | 'loop' | 'practising' | 'youPlay' | 'handAudio'>

/**
 * The passage a play record belongs to, or null for one from before records kept their setup. The
 * hands: with the keyboard, what the player said they practised. Without it, and before milestone
 * 18, the hand the player muted (or You play left silent), else both: the app never guesses.
 */
export function passageOf(record: Setup): Passage | null {
  const { songId, loop } = record
  if (loop === undefined) return null
  return { songId, loop, hands: record.practising ?? silentHand(record) }
}

function silentHand({ youPlay, handAudio }: Setup): PractisedHands {
  if (youPlay !== undefined && youPlay !== 'none') return youPlay
  if (handAudio === undefined) return 'both'
  // Only a muted hand says which hand is practised: a solo is for hearing a hand, so says nothing.
  const right = handAudio.right === 'muted'
  const left = handAudio.left === 'muted'
  if (right === left) return 'both'
  return right ? 'right' : 'left'
}
