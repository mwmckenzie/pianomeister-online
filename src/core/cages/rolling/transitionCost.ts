import { balanceScales } from './balanceScales'
import type { HandWindow } from './HandWindow'
import { isReshape } from './isReshape'
import type { OnsetGroup } from './OnsetGroup'
import { ROLLING_COSTS } from './ROLLING_COSTS'
import type { RollingSettings } from './RollingSettings'

/**
 * What going from `from` to `to` at `group` costs (milestone 11.5): a reshape costs its change
 * of width; a move a fixed cost plus its distance, cheaper when the hand was free before the
 * group and dearer under legato. A moving hand takes its new shape on the way: no shape cost.
 */
export function transitionCost(
  from: HandWindow,
  to: HandWindow,
  group: OnsetGroup,
  settings: RollingSettings,
): number {
  if (from.lo === to.lo && from.hi === to.hi) return 0
  if (isReshape(from, to))
    return ROLLING_COSTS.shape * Math.abs(to.hi - to.lo - (from.hi - from.lo))
  const distance = Math.abs(to.lo + to.hi - (from.lo + from.hi)) / 2
  const free = Math.min(1, group.freeBeats / ROLLING_COSTS.freeFullBeats)
  const timing =
    ROLLING_COSTS.legatoFactor + (ROLLING_COSTS.freeFactor - ROLLING_COSTS.legatoFactor) * free
  const move = ROLLING_COSTS.moveFixed + ROLLING_COSTS.movePerSemitone * distance
  return move * timing * balanceScales(settings.balance).move
}
