import type { Hand } from '../hands/Hand'
import type { SilentHands } from './SilentHands'

/** Whether `hand` is one of `hands`: those practised, or those left silent. */
export function playsHand(hands: SilentHands, hand: Hand): boolean {
  return hands === 'both' || hands === hand
}
