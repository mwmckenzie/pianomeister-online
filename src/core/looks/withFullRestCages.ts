import type { Look } from './Look'

/** "Carried bars" up to settings v17: the default, and the value of every built-in look. */
export const OLD_CARRIED = 0.5

/** "Carried bars" from settings v18: a resting hand's cage keeps its full strength. */
export const FULL_CARRIED = 1

/**
 * A look's values with "Carried bars" left at the old default moved to the new one (settings
 * v18); any other value was chosen, and stays. A key the look lacks takes the default anyway.
 */
export function withFullRestCages(values: Look['values']): Look['values'] {
  return values['handCages.carried'] === OLD_CARRIED
    ? { ...values, 'handCages.carried': FULL_CARRIED }
    : values
}
