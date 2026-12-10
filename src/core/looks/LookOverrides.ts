import type { SettingKey } from '../settings/SettingKey'

/**
 * Changes made to built-in looks by "Set for all looks" (milestone 11.6, brief decision 135):
 * built-in id → look key → value. An app setting beside the colour sets: built-ins themselves
 * never change, and Reset to original clears a look's entry.
 */
export type LookOverrides = Readonly<Record<string, Readonly<Partial<Record<SettingKey, unknown>>>>>
