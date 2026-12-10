// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { mergeLookOverrides } from './mergeLookOverrides'

describe('mergeLookOverrides (backup 1.7, the colour sets’ rule)', () => {
  it('takes a backup’s overrides only for built-ins not changed here', () => {
    expect(
      mergeLookOverrides(
        { 'builtin:study': { 'lines.nowGlow': 1 } },
        {
          'builtin:study': { 'lines.nowGlow': 3 },
          'builtin:neon': { 'render.bloomStrength': 0.5 },
        },
      ),
    ).toEqual({
      'builtin:study': { 'lines.nowGlow': 1 },
      'builtin:neon': { 'render.bloomStrength': 0.5 },
    })
  })

  it('an empty entry here counts as not changed', () => {
    expect(
      mergeLookOverrides({ 'builtin:study': {} }, { 'builtin:study': { 'lines.nowGlow': 3 } }),
    ).toEqual({ 'builtin:study': { 'lines.nowGlow': 3 } })
  })
})
