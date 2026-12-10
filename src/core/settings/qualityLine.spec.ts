// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS } from './DEFAULT_SETTINGS'
import { qualityLine } from './qualityLine'
import { withSetting } from './settingValues'

describe('qualityLine', () => {
  it('says what the level does (mockup QGQuality)', () => {
    const balanced = withSetting(DEFAULT_SETTINGS, 'render.quality', 'balanced')
    expect(qualityLine(balanced.render)).toBe(
      'Balanced: quarter-resolution bloom, simpler Smoke, Liquid, Crystal and Bubbles.',
    )
  })

  it('adds "· modified" after a hand change', () => {
    const changed = withSetting(DEFAULT_SETTINGS, 'render.maxPixelRatio', 2)
    expect(qualityLine(changed.render)).toBe(
      'High · modified: half-resolution bloom and every effect.',
    )
  })
})
