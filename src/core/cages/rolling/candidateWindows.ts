import { PIANO_HIGH } from '../PIANO_HIGH'
import { PIANO_LOW } from '../PIANO_LOW'
import type { HandWindow } from './HandWindow'
import type { RollingSettings } from './RollingSettings'

/**
 * The hand states that can play a group (milestone 11.5): every window within the 88 keys
 * covering its keys, at least the minimum width and at most the maximum stretch wide. A group
 * wider than the stretch gets exactly its span (a stretched state), its only choice.
 */
export function candidateWindows(
  group: { readonly low: number; readonly high: number },
  settings: RollingSettings,
): HandWindow[] {
  const { low, high } = group
  const span = high - low
  if (span > settings.maxStretch) return [{ lo: low, hi: high }]
  const out: HandWindow[] = []
  for (let width = Math.max(settings.minWidth, span); width <= settings.maxStretch; width++) {
    const from = Math.max(PIANO_LOW, high - width)
    const to = Math.min(low, PIANO_HIGH - width)
    for (let lo = from; lo <= to; lo++) out.push({ lo, hi: lo + width })
  }
  return out
}
