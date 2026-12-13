// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { playabilityIssues } from './playabilityIssues'

/** 480 ticks a second, so ticks read as milliseconds × 0.48. */
const seconds = (tick: number) => tick / 480
const n = (midi: number, startTick: number, endTick: number, hand: 'R' | 'L' = 'R') => ({
  midi,
  startTick,
  endTick,
  hand,
})

describe('playabilityIssues', () => {
  it('accepts a tenth, flags an eleventh', () => {
    expect(playabilityIssues([n(60, 0, 480), n(76, 0, 480)], seconds)).toEqual([])
    expect(playabilityIssues([n(60, 0, 480), n(77, 0, 480)], seconds)).toEqual([
      { hand: 'R', kind: 'width', tick: 0, value: 17 },
    ])
  })

  it('counts notes starting within 40 ms as one chord', () => {
    expect(playabilityIssues([n(48, 0, 480), n(72, 19, 480)], seconds)).toHaveLength(1)
    expect(playabilityIssues([n(48, 0, 480), n(72, 24, 480)], seconds)).toEqual([])
  })

  it('accepts five notes sounding, flags six', () => {
    const five = [60, 62, 64, 65, 67].map((m) => n(m, 0, 480))
    expect(playabilityIssues(five, seconds)).toEqual([])
    expect(playabilityIssues([...five, n(69, 240, 480)], seconds)).toEqual([
      { hand: 'R', kind: 'notes', tick: 240, value: 6 },
    ])
  })

  it('ignores legato overlap and a key struck again', () => {
    const five = [60, 62, 64, 65, 67].map((m) => n(m, 0, 480))
    // A sixth note just as the five end (within 60 ms): overlap, not held.
    expect(
      playabilityIssues([...five.map((x) => ({ ...x, endTick: 490 })), n(69, 480, 960)], seconds),
    ).toEqual([])
    // The same key struck again releases the first.
    const repeated = [
      n(60, 0, 960),
      n(60, 240, 960),
      n(62, 240, 960),
      n(64, 240, 960),
      n(65, 240, 960),
      n(67, 240, 960),
    ]
    expect(playabilityIssues(repeated, seconds)).toEqual([])
  })

  it('checks each hand on its own', () => {
    expect(playabilityIssues([n(40, 0, 480, 'L'), n(72, 0, 480, 'R')], seconds)).toEqual([])
  })
})
