import type { Hand } from '../../hands/Hand'
import type { HandWindow } from './HandWindow'

/**
 * A hand moving from one position to the next (milestone 11.5): from the release of its last
 * note needing the old keys (`start`) to the first onset in the new ones (`end`); `start = end`
 * when it moves under legato. Drawn as a move ribbon.
 */
export interface HandMove {
  readonly hand: Hand
  readonly from: HandWindow
  readonly to: HandWindow
  readonly start: number
  readonly end: number
}
