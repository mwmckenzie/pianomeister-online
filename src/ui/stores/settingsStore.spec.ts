import 'fake-indexeddb/auto'

import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import { BUILT_IN_LOOKS } from '@/core/looks/BUILT_IN_LOOKS'
import { isCustomised } from '@/core/looks/effectiveLook'
import { allLooks, captureLook } from '@/core/looks/lookValues'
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

describe('settings store: Set for all looks (milestone 11.6)', () => {
  it('sets every saved look and built-in, and Undo puts each back exactly', () => {
    const store = useSettingsStore()
    const saved = captureLook(store.settings, 'mine', 'Mine')
    store.setLooks({ ...store.looks, saved: [saved] })
    store.replace(withSetting(store.settings, 'render.bloomStrength', 0.45))
    const { count, undo } = store.setForAll('render.bloomStrength')
    expect(count).toBe(1 + BUILT_IN_LOOKS.length)
    expect(store.looks.saved[0]?.values['render.bloomStrength']).toBe(0.45)
    const study = allLooks(store.looks).find((l) => l.id === 'builtin:study')!
    expect(study.values['render.bloomStrength']).toBe(0.45)
    expect(isCustomised(study, store.looks.overrides)).toBe(true)
    store.undoSetForAll(undo)
    expect(store.looks.saved[0]).toBe(saved)
    expect(store.looks.overrides).toEqual({})
  })

  it('Reset to original clears a built-in’s overrides; Undo brings them back', () => {
    const store = useSettingsStore()
    store.replace(withSetting(store.settings, 'lines.nowGlow', 2))
    store.setForAll('lines.nowGlow')
    const undo = store.resetLookToOriginal('builtin:study')
    expect(store.looks.overrides?.['builtin:study']).toBeUndefined()
    expect(store.looks.overrides?.['builtin:classic']).toEqual({ 'lines.nowGlow': 2 })
    store.undoSetForAll(undo)
    expect(store.looks.overrides?.['builtin:study']).toEqual({ 'lines.nowGlow': 2 })
  })

  it('keeps the overrides with the settings across a reload', async () => {
    const store = useSettingsStore()
    store.replace(withSetting(store.settings, 'lines.nowGlow', 2))
    store.setForAll('lines.nowGlow')
    await nextTick()
    setActivePinia(createPinia())
    expect(useSettingsStore().looks.overrides?.['builtin:study']).toEqual({ 'lines.nowGlow': 2 })
  })
})
