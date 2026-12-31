import type { Passage } from './Passage'

/**
 * Which passages of a list need their hands named: those that share the song and bars with
 * another of other hands. Elsewhere the hands are left out (milestone 18, the display rule).
 */
export function handsDecide(passages: readonly Passage[]): (passage: Passage) => boolean {
  const bars = (p: Passage) =>
    `${p.songId}|${p.loop === null ? 'full' : `${p.loop.startBar}-${p.loop.endBar}`}`
  const hands = new Map<string, Set<string>>()
  for (const p of passages) hands.set(bars(p), (hands.get(bars(p)) ?? new Set()).add(p.hands))
  return (p) => (hands.get(bars(p))?.size ?? 0) > 1
}
