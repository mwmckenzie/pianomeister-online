import 'fake-indexeddb/auto'

import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import { BUILT_IN_LOOKS } from '@/core/looks/BUILT_IN_LOOKS'
import { isCustomised } from '@/core/looks/effectiveLook'
import { allLooks, captureLook } from '@/core/looks/lookValues'
import { withSetting } from '@/core/settings/settingValues'
import { captureStage } from '@/core/stages/stageValues'
import { Looks } from '@/data/Looks'
import { Stages } from '@/data/Stages'

import { appDatabase } from './appDatabase'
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

/** The picked look and stage as localStorage holds them: what a reload would read. */
function storedPicks(): { readonly look: string | null; readonly stage: string | null } {
  const raw = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}') as {
    looks?: { active?: string | null }
    stages?: { active?: string | null }
  }
  return { look: raw.looks?.active ?? null, stage: raw.stages?.active ?? null }
}

describe('settings store: a pick waits for its write (fix(m9.1))', () => {
  it('stores the pick of a new look only once the database has it', async () => {
    const store = useSettingsStore()
    const look = captureLook(store.settings, 'fix-m9-1-look', 'Saved just now')
    store.setLooks({ ...store.looks, active: look.id, saved: [...store.looks.saved, look] })
    await nextTick()
    // A reload straight after saving reads this: never a look the database may not have yet.
    expect(storedPicks().look).not.toBe(look.id)
    await vi.waitFor(() => expect(store.looks.active).toBe(look.id))
    expect((await new Looks(appDatabase()).list()).map((l) => l.id)).toContain(look.id)
    await nextTick()
    expect(storedPicks().look).toBe(look.id)
  })

  it('a look picked while the write is pending stays picked', async () => {
    const store = useSettingsStore()
    const look = captureLook(store.settings, 'fix-m9-1-later', 'Saved, then another picked')
    store.setLooks({ ...store.looks, active: look.id, saved: [...store.looks.saved, look] })
    store.setLooks({ ...store.looks, active: 'builtin:study' })
    await vi.waitFor(async () =>
      expect((await new Looks(appDatabase()).list()).map((l) => l.id)).toContain(look.id),
    )
    await nextTick()
    expect(store.looks.active).toBe('builtin:study')
  })

  it('stores the pick of a new stage only once the database has it', async () => {
    const store = useSettingsStore()
    const stage = captureStage(store.settings, 'fix-m9-1-stage', 'Stage saved just now')
    store.setStages({ active: stage.id, saved: [...store.stages.saved, stage] })
    await nextTick()
    expect(storedPicks().stage).not.toBe(stage.id)
    await vi.waitFor(() => expect(store.stages.active).toBe(stage.id))
    expect((await new Stages(appDatabase()).list()).map((s) => s.id)).toContain(stage.id)
    await nextTick()
    expect(storedPicks().stage).toBe(stage.id)
  })
})
