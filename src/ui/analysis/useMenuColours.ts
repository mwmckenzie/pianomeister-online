import { computed, type ComputedRef } from 'vue'

import { useSettingsStore } from '../stores/settingsStore'

/**
 * The menu colours (Settings → Appearance), as Home and Stats draw with them: the analysis page's
 * marks that stand only for a measure follow them (Matt, round 5). Early and late keep their own.
 */
export function useMenuColours(): ComputedRef<{
  readonly primary: string
  readonly secondary: string
}> {
  const settings = useSettingsStore()
  return computed(() => ({
    primary: settings.settings.appearance.primary,
    secondary: settings.settings.appearance.secondary,
  }))
}
