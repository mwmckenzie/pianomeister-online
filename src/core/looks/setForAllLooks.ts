import type { SettingKey } from '../settings/SettingKey'
import { BUILT_IN_LOOKS } from './BUILT_IN_LOOKS'
import type { Look } from './Look'
import type { LookOverrides } from './LookOverrides'

/**
 * "Set for all looks" (milestone 11.6, brief decision 135): `values` (a setting and the keys
 * that go with it) into every saved look (its `updatedAt` too) and, as overrides, every
 * built-in. A look where the setting is hidden still takes it as it is. Pure; the result says
 * how many looks changed and carries what Undo needs to put every look and override back
 * exactly as they were.
 */
export function setForAllLooks(
  values: ReadonlyMap<SettingKey, unknown>,
  saved: readonly Look[],
  overrides: LookOverrides,
  now = new Date().toISOString(),
): {
  readonly saved: readonly Look[]
  readonly overrides: LookOverrides
  /** Saved looks and built-ins. */
  readonly count: number
  readonly undo: { readonly saved: readonly Look[]; readonly overrides: LookOverrides }
} {
  const entries = Object.fromEntries(values)
  return {
    saved: saved.map((look) => ({
      ...look,
      updatedAt: now,
      values: { ...look.values, ...entries },
    })),
    overrides: Object.fromEntries(
      BUILT_IN_LOOKS.map((look) => [look.id, { ...overrides[look.id], ...entries }]),
    ),
    count: saved.length + BUILT_IN_LOOKS.length,
    undo: { saved, overrides },
  }
}

/** Reset to original (milestone 11.6): a built-in without its overrides. */
export function resetToOriginal(overrides: LookOverrides, id: string): LookOverrides {
  return Object.fromEntries(Object.entries(overrides).filter(([key]) => key !== id))
}
