import type { LooksState } from './LooksState'

/** No saved looks, none picked, no built-in overrides. */
export const EMPTY_LOOKS: LooksState = { active: null, saved: [], overrides: {} }
