import type { PractisedHands } from '@/core/play/PractisedHands'

/** "right hand", "left hand", "both hands". */
export function handsLabel(hands: PractisedHands): string {
  return hands === 'both' ? 'both hands' : `${hands} hand`
}
