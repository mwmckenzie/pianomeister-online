import { balanceScales } from './balanceScales'
import type { HandWindow } from './HandWindow'
import type { OnsetGroup } from './OnsetGroup'
import { ROLLING_COSTS } from './ROLLING_COSTS'
import type { RollingSettings } from './RollingSettings'

const middle = (g: { readonly low: number; readonly high: number }) => (g.low + g.high) / 2

/**
 * What holding `window` through `group` costs (milestone 11.5):
 * - comfort: nothing up to the comfortable span, then quadratic, times the beats it is held;
 * - fit: the window's centre against what it plays, leaning a third towards the next group, so
 *   spare room points ahead (rule 4);
 * - a trace of width, so of two equal windows the narrower wins.
 */
export function stateCost(
  window: HandWindow,
  group: OnsetGroup,
  next: OnsetGroup | undefined,
  settings: RollingSettings,
): number {
  const width = window.hi - window.lo
  const over = Math.max(0, width - settings.comfortSpan)
  const comfort =
    ROLLING_COSTS.comfort * balanceScales(settings.balance).comfort * over * over * group.holdBeats
  const target = next === undefined ? middle(group) : (2 * middle(group) + middle(next)) / 3
  const fit = ROLLING_COSTS.fit * Math.abs((window.lo + window.hi) / 2 - target)
  return comfort + fit + ROLLING_COSTS.width * width
}
