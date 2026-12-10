import 'fake-indexeddb/auto'

import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { withSetting } from '@/core/settings/settingValues'

import { useSettingsStore } from './settingsStore'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('settings store: the listening overlay (milestone 11.6)', () => {
  it('keeps a stage change made while listening temporary, as a look change', () => {
    const store = useSettingsStore()
    const own = store.settings
    store.setOverlay(withSetting(own, 'lines.nowGlow', 2.5))
    store.replace(withSetting(store.settings, 'camera.tiltDeg', 70))
    expect(store.settings.camera.tiltDeg).toBe(70)
    expect(store.ownSettings().camera.tiltDeg).toBe(own.camera.tiltDeg)
    store.endOverlay()
    expect(store.settings.camera.tiltDeg).toBe(own.camera.tiltDeg)
    expect(store.settings.lines.nowGlow).toBe(own.lines.nowGlow)
  })
})
