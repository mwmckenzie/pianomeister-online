import type { InjectionKey } from 'vue'

import type { SettingKey } from '@/core/settings/SettingKey'

/**
 * "Set for all looks" (milestone 11.6, brief decision 135), provided by the playfield panel's
 * Look tab to its rows: look settings there show the button beside their reset.
 */
export interface SetForAll {
  /** True when some look has another value for `key`: the button is bright. */
  differs(key: SettingKey): boolean
  /** Sets the value on screen into every look (a notice with Undo). */
  set(key: SettingKey): void
}

export const setForAllKey: InjectionKey<SetForAll> = Symbol('setForAll')
