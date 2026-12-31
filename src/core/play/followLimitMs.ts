import { FOLLOWING } from './FOLLOWING'

/** How far from the song a player is followed in a time through of this length, ms. */
export function followLimitMs(lengthMs: number): number {
  return Math.min(FOLLOWING.maxMs, FOLLOWING.maxShare * lengthMs)
}
