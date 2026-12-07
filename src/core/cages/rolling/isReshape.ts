import type { HandWindow } from './HandWindow'

/**
 * Whether going from `a` to `b` is the hand changing shape, not moving (milestone 11.5): one
 * edge stays (a finger reaches or closes) or the centre stays (the hand spreads or closes).
 */
export function isReshape(a: HandWindow, b: HandWindow): boolean {
  return a.lo === b.lo || a.hi === b.hi || a.lo + a.hi === b.lo + b.hi
}
