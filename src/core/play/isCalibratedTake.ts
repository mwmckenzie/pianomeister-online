import type { Take } from './Take'

/**
 * Whether a take's keyboard was calibrated when it was recorded. From milestone 18 nothing is
 * recorded before that; milestone 17 also recorded without, at an input offset of 0.
 */
export function isCalibratedTake(take: Pick<Take, 'practising' | 'inputOffsetMs'>): boolean {
  return take.practising !== undefined || take.inputOffsetMs !== 0
}
