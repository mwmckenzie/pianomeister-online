import { describe, expect, it } from 'vitest'

import { SETTINGS_REGISTRY } from './SETTINGS_REGISTRY'
import type { NumberSetting } from './SettingDefinition'

const numbers = Object.entries(SETTINGS_REGISTRY).filter(
  (e): e is [string, NumberSetting] => e[1].kind === 'number',
)
const def = (key: keyof typeof SETTINGS_REGISTRY) => SETTINGS_REGISTRY[key] as NumberSetting
const SHOWN: Record<string, number> = { mm: 23.5, percent: 100 }
const shown = (d: NumberSetting, v: number) => v * (SHOWN[d.unit] ?? 1)

describe('withFineSteps (milestone 11 Phase 1d)', () => {
  it('makes steps at least 5× finer, clean (1-2-5) in the stored unit', () => {
    for (const [key, d] of numbers) {
      if (d.whole === true) continue
      const coarse = d.coarseStep as number
      expect(d.step * 5, key).toBeLessThanOrEqual(coarse * (1 + 1e-9))
      const step = d.step
      const mantissa = step / 10 ** Math.floor(Math.log10(step) + 1e-9)
      expect(
        [1, 2, 5].some((m) => Math.abs(mantissa - m) < 1e-6),
        `${key}: ${step}`,
      ).toBe(true)
    }
  })

  it('gives the steps listed in the plan', () => {
    expect(def('camera.tiltDeg').step).toBe(0.2)
    expect(def('opacity.lane').step).toBe(0.01)
    expect(def('audio.master').step).toBe(0.002)
    expect(def('audio.crossfade').step).toBe(0.1)
    expect(def('effects.pulseDecayMs').step).toBe(2)
    // 0.05 and 0.01 world units: 1.175 → 0.235 mm and 0.235 → 0.047 mm.
    expect(def('keyboard.thickness').step).toBe(0.01)
    expect(def('keyboard.gap').step).toBe(0.002)
  })

  it('keeps the old step for Shift+arrow and whole-only settings as they were', () => {
    expect(def('camera.tiltDeg').coarseStep).toBe(1)
    for (const key of [
      'practice.tempoStep',
      'practice.preRollBeats',
      'render.particleBudget',
      'names.textSize',
      'names.height',
      'names.keySize',
    ] as const) {
      expect(def(key).whole, key).toBe(true)
      expect(def(key).coarseStep, key).toBeUndefined()
    }
    expect(def('render.particleBudget').step).toBe(256)
  })

  it('shows enough decimals to tell every step apart', () => {
    for (const [key, d] of numbers) {
      expect(10 ** -d.digits, key).toBeLessThanOrEqual(shown(d, d.step) * (1 + 1e-9))
    }
  })

  it('keeps every default, and every old stop, on the new grid', () => {
    for (const [key, d] of numbers) {
      const steps = (d.default - d.min) / d.step
      // A grand's 12 mm (12/23.5) was off the old grid too; "default" allows half a step.
      if (key !== 'keyboard.blackHeight')
        expect(Math.abs(steps - Math.round(steps)), key).toBeLessThan(1e-6)
      const ratio = (d.coarseStep ?? d.step) / d.step
      expect(Math.abs(ratio - Math.round(ratio)), key).toBeLessThan(1e-6)
    }
  })

  it('leaves every minimum as it was (only the tempo slider got a new one)', () => {
    expect(def('audio.crossfade').min).toBe(0)
    expect(def('practice.preRollBeats').min).toBe(0)
    expect(def('appearance.hideControlsAfter').min).toBe(0.5)
  })
})
