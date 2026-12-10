// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { notesOutsideCage } from './notesOutsideCage'

const n = (midi: number, startTick: number, endTick: number) => ({ midi, startTick, endTick })

describe('notesOutsideCage', () => {
  const cage = [
    { lo: 60, hi: 67, start: 0, end: 100 },
    { lo: 60, hi: 67, start: 100, end: 200, toLo: 70, toHi: 77 },
  ]

  it('finds nothing when every note is inside for its whole duration', () => {
    expect(notesOutsideCage([n(60, 0, 100), n(67, 50, 120), n(72, 150, 200)], cage)).toEqual([])
  })

  it('finds a note outside the keys, past the cage’s end, or left behind by a slope', () => {
    expect(notesOutsideCage([n(68, 0, 10)], cage)).toHaveLength(1)
    expect(notesOutsideCage([n(70, 150, 250)], cage)).toHaveLength(1)
    // 60 is inside at 100 but the low edge has left it by 150.
    expect(notesOutsideCage([n(60, 90, 150)], cage)).toHaveLength(1)
  })

  it('finds a note across a gap between spans', () => {
    const gap = [
      { lo: 60, hi: 67, start: 0, end: 100 },
      { lo: 60, hi: 67, start: 110, end: 200 },
    ]
    expect(notesOutsideCage([n(62, 90, 120)], gap)).toHaveLength(1)
  })

  it('checks only until the hand lets go (a pedal-held tail is outside by design)', () => {
    expect(notesOutsideCage([n(60, 90, 150)], cage, () => 100)).toEqual([])
  })
})
