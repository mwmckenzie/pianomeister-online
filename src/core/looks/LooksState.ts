import type { Look } from './Look'
import type { LookOverrides } from './LookOverrides'

/**
 * Saved looks and the one picked last (null = none picked since the defaults), device-wide
 * (brief decision 121): saved looks in the database, the picked id beside the settings; and
 * the built-ins' overrides (milestone 11.6), beside the settings too.
 */
export interface LooksState {
  readonly active: string | null
  readonly saved: readonly Look[]
  /** None when missing. */
  readonly overrides?: LookOverrides
}
