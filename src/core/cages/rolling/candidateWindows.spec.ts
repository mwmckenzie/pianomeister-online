// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { candidateWindows } from './candidateWindows'
import { DEFAULT_ROLLING_SETTINGS as S } from './DEFAULT_ROLLING_SETTINGS'

describe('candidateWindows', () => {
  it('lists every window covering the keys, minimum width to maximum stretch', () => {
    const windows = candidateWindows({ low: 60, high: 64 }, S)
    expect(windows.every((w) => w.lo <= 60 && w.hi >= 64)).toBe(true)
    expect(Math.min(...windows.map((w) => w.hi - w.lo))).toBe(5)
    expect(Math.max(...windows.map((w) => w.hi - w.lo))).toBe(12)
    // Width 5: lo 59 or 60; … width 12: lo 52 to 60.
    expect(windows).toHaveLength([5, 6, 7, 8, 9, 10, 11, 12].reduce((n, w) => n + w - 3, 0))
  })

  it('gives a chord wider than the stretch exactly its span', () => {
    expect(candidateWindows({ low: 40, high: 60 }, S)).toEqual([{ lo: 40, hi: 60 }])
  })

  it('stays within the 88 keys', () => {
    const top = candidateWindows({ low: 108, high: 108 }, S)
    const bottom = candidateWindows({ low: 21, high: 21 }, S)
    expect([...top, ...bottom].every((w) => w.lo >= 21 && w.hi <= 108)).toBe(true)
    expect(top.length).toBeGreaterThan(0)
    expect(bottom.length).toBeGreaterThan(0)
  })
})
