import type { Hand } from '../hands/Hand'
import type { PractisedHands } from '../play/PractisedHands'

/**
 * What loudness is told apart by: each hand there is to play, or the one practised. A single null
 * where the song's hands aren't known: then both are one.
 */
export function loudnessParts(
  practised: PractisedHands,
  handsKnown: boolean,
  written: ReadonlySet<Hand>,
): readonly (Hand | null)[] {
  if (practised !== 'both') return [practised]
  return handsKnown ? (['right', 'left'] as const).filter((hand) => written.has(hand)) : [null]
}
