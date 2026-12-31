import type { PractisedHands } from './PractisedHands'
import type { Take } from './Take'

/** The hands a take was practised with; milestone 17's You play at None stood for both. */
export function practisedIn(take: Pick<Take, 'practising' | 'youPlay'>): PractisedHands {
  if (take.practising !== undefined) return take.practising
  return take.youPlay === undefined || take.youPlay === 'none' ? 'both' : take.youPlay
}
