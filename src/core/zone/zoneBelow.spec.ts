import { describe, expect, it } from 'vitest'

import { boxMeetsZone } from './boxMeetsZone'
import type { ProtectedZone } from './ProtectedZone'
import { zoneBelow } from './zoneBelow'

/** A highway from y 280 (x 50–740) up to y 40 (x 250–540), and the keyboard under it. */
const ZONE: ProtectedZone = {
  highway: [
    { x: 50, y: 280 },
    { x: 740, y: 280 },
    { x: 540, y: 40 },
    { x: 250, y: 40 },
  ],
  keyboard: { left: 0, top: 278, right: 792, bottom: 360 },
}

describe('zoneBelow', () => {
  it('cuts the trapezoid at the band, its far corners moved down its sides', () => {
    const zone = zoneBelow(ZONE, 76)
    expect(zone.highway[0]).toEqual({ x: 50, y: 280 })
    expect(zone.highway[1]).toEqual({ x: 740, y: 280 })
    expect(zone.highway[2].y).toBe(76)
    expect(zone.highway[2].x).toBeCloseTo(570, 6)
    expect(zone.highway[3].y).toBe(76)
    expect(zone.highway[3].x).toBeCloseTo(220, 6)
    expect(zone.keyboard).toBe(ZONE.keyboard)
  })

  it('frees the band above it, and nothing below it', () => {
    const inBand = { left: 400, top: 28, right: 450, bottom: 72 }
    expect(boxMeetsZone(inBand, ZONE)).toBe(true)
    expect(boxMeetsZone(inBand, zoneBelow(ZONE, 76))).toBe(false)
    const under = { left: 400, top: 80, right: 450, bottom: 120 }
    expect(boxMeetsZone(under, zoneBelow(ZONE, 76))).toBe(true)
  })

  it('leaves a zone that starts below the band as it is', () => {
    const low: ProtectedZone = {
      ...ZONE,
      highway: [ZONE.highway[0], ZONE.highway[1], { x: 600, y: 106 }, { x: 190, y: 106 }],
    }
    expect(zoneBelow(low, 76)).toBe(low)
  })
})
