// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS } from '../settings/DEFAULT_SETTINGS'
import { SETTING_KEYS } from '../settings/SETTING_KEYS'
import { settingDefinition, withSetting } from '../settings/settingValues'
import { BUILT_IN_LOOKS } from './BUILT_IN_LOOKS'
import { effectiveLook, isCustomised } from './effectiveLook'
import { customKeyOf, linkedLookKeys } from './linkedLookKeys'
import { LOOK_KEYS } from './LOOK_KEYS'
import { allLooks, captureLook } from './lookValues'
import { readLookOverrides } from './readLooks'
import { resetToOriginal, setForAllLooks } from './setForAllLooks'

const NOW = '2026-12-10T10:00:00.000Z'
const mine = captureLook(DEFAULT_SETTINGS, 'm', 'Mine', '2026-12-01T00:00:00.000Z')
const other = captureLook(withSetting(DEFAULT_SETTINGS, 'lines.nowGlow', 1), 'o', 'Other', NOW)
const study = BUILT_IN_LOOKS.find((l) => l.id === 'builtin:study')!

describe('Set for all looks (milestone 11.6)', () => {
  const values = new Map([['render.bloomStrength', 0.45]] as const)
  const result = setForAllLooks(
    values,
    [mine, other],
    { 'builtin:classic': { 'lines.nowGlow': 2 } },
    NOW,
  )

  it('sets every saved look, its updatedAt too', () => {
    expect(result.saved.map((l) => [l.values['render.bloomStrength'], l.updatedAt])).toEqual([
      [0.45, NOW],
      [0.45, NOW],
    ])
    expect(result.saved[1]?.values['lines.nowGlow']).toBe(1)
  })

  it('sets every built-in as an override, keeping its other overrides', () => {
    expect(Object.keys(result.overrides).sort()).toEqual(BUILT_IN_LOOKS.map((l) => l.id).sort())
    expect(result.overrides['builtin:classic']).toEqual({
      'lines.nowGlow': 2,
      'render.bloomStrength': 0.45,
    })
    expect(result.count).toBe(2 + BUILT_IN_LOOKS.length)
  })

  it('carries exactly what was before, for Undo', () => {
    expect(result.undo).toEqual({
      saved: [mine, other],
      overrides: { 'builtin:classic': { 'lines.nowGlow': 2 } },
    })
  })

  it('a built-in with overrides is used with them, and called customised', () => {
    expect(effectiveLook(study, result.overrides).values['render.bloomStrength']).toBe(0.45)
    expect(isCustomised(study, result.overrides)).toBe(true)
    expect(isCustomised(study, {})).toBe(false)
    expect(isCustomised(mine, { m: { 'lines.nowGlow': 1 } })).toBe(false)
    const listed = allLooks({ active: null, saved: [], overrides: result.overrides })
    expect(listed.find((l) => l.id === study.id)?.values['render.bloomStrength']).toBe(0.45)
    // The built-ins themselves never change.
    expect(study.values['render.bloomStrength']).not.toBe(0.45)
  })

  it('Reset to original clears one built-in only', () => {
    const reset = resetToOriginal(result.overrides, 'builtin:study')
    expect('builtin:study' in reset).toBe(false)
    expect(reset['builtin:classic']).toEqual(result.overrides['builtin:classic'])
  })

  it('reads stored overrides for built-ins only, validated as look values', () => {
    expect(
      readLookOverrides({
        'builtin:study': { 'lines.nowGlow': 99, 'camera.tiltDeg': 60, 'render.quality': 'high' },
        mine: { 'lines.nowGlow': 1 },
        'builtin:classic': 'x',
      }),
    ).toEqual({ 'builtin:study': { 'lines.nowGlow': 3 } })
  })
})

describe('the keys that go with a setting (plan answer 11)', () => {
  it('a colour on Custom brings its custom colour; otherwise just the key', () => {
    const custom = withSetting(DEFAULT_SETTINGS, 'pedal.borderColor', 'custom')
    expect(linkedLookKeys('pedal.borderColor', custom)).toEqual([
      'pedal.borderColor',
      'pedal.borderCustom',
    ])
    const primary = withSetting(DEFAULT_SETTINGS, 'pedal.borderColor', 'primary')
    expect(linkedLookKeys('pedal.borderColor', primary)).toEqual(['pedal.borderColor'])
    expect(linkedLookKeys('lines.nowGlow', DEFAULT_SETTINGS)).toEqual(['lines.nowGlow'])
  })

  it('Note colours bring the look’s copy of a set and the Mono and Two-tone colours', () => {
    expect(linkedLookKeys('notes.palette', DEFAULT_SETTINGS)).toEqual([
      'notes.palette',
      'notes.paletteSaved',
      'notes.paletteMono',
      'notes.paletteWhite',
      'notes.paletteBlack',
    ])
  })

  it('every look colour that offers Custom has its custom colour', () => {
    const missing = LOOK_KEYS.filter((key) => {
      const def = settingDefinition(key)
      return (
        def.kind === 'choice' &&
        def.options.some((o) => o.value === 'custom') &&
        customKeyOf(key) === null
      )
    })
    expect(missing).toEqual([])
    expect(SETTING_KEYS).toContain('pedal.borderCustom')
  })
})
