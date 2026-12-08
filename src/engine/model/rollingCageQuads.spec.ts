// @vitest-environment node
import { describe, expect, it } from 'vitest'

import type { RollingCages } from '@/core/cages/rolling/RollingCages'

import { keyLayout } from './keyLayout'
import { KEYBOARD } from './KEYBOARD'
import { rollingCageQuads } from './rollingCageQuads'

const BEAT = 480
const left = (midi: number) => keyLayout()[midi - KEYBOARD.lowest]?.x ?? NaN
const right = (midi: number) => {
  const k = keyLayout()[midi - KEYBOARD.lowest]
  return k === undefined ? NaN : k.x + k.width
}

/** One right-hand outline 60–67 with a bulge to 72 in beat 2, a reshape at beat 2, a move. */
const plan: RollingCages = {
  positions: [
    { hand: 'right', lo: 60, hi: 67, start: 0, end: 2 * BEAT, stretched: false },
    { hand: 'right', lo: 62, hi: 67, start: 2 * BEAT, end: 4 * BEAT, stretched: false },
    { hand: 'right', lo: 72, hi: 79, start: 5 * BEAT, end: 8 * BEAT, stretched: false },
  ],
  moves: [
    {
      hand: 'right',
      from: { lo: 62, hi: 67 },
      to: { lo: 72, hi: 79 },
      start: 4 * BEAT,
      end: 5 * BEAT,
    },
  ],
  overlaps: [{ lo: 55, hi: 57, start: 0, end: BEAT }],
  rests: [{ hand: 'right', start: 3 * BEAT, end: 4 * BEAT }],
  reaches: [],
  likelyWrongHand: [],
  pedalHolds: [],
  outlines: [
    {
      hand: 'right',
      start: 0,
      end: 4 * BEAT,
      lo: [
        { tick: 0, key: 60 },
        { tick: 4 * BEAT, key: 60 },
      ],
      hi: [
        { tick: 0, key: 67 },
        { tick: 900, key: 67 },
        { tick: 1020, key: 72 },
        { tick: 4 * BEAT, key: 72 },
      ],
    },
    {
      hand: 'right',
      start: 5 * BEAT,
      end: 8 * BEAT,
      lo: [
        { tick: 5 * BEAT, key: 72 },
        { tick: 8 * BEAT, key: 72 },
      ],
      hi: [
        { tick: 5 * BEAT, key: 79 },
        { tick: 8 * BEAT, key: 79 },
      ],
    },
  ],
}

describe('rollingCageQuads', () => {
  const quads = rollingCageQuads(plan, 'right', () => BEAT)
  const cages = quads.filter((q) => q.kind === 'cage')

  it('cuts each outline into slices that join, closed only at its ends', () => {
    const first = cages.filter((q) => q.spanStart === 0)
    expect(first[0]?.startTick).toBe(0)
    expect(first[first.length - 1]?.endTick).toBe(4 * BEAT)
    expect(first.slice(1).map((q) => q.startTick)).toEqual(first.slice(0, -1).map((q) => q.endTick))
    expect(first.map((q) => q.openStart)).toEqual(first.map((_, i) => i > 0))
    expect(first.map((q) => q.openEnd)).toEqual(first.map((_, i) => i < first.length - 1))
  })

  it('follows the edges, sloped where they slope', () => {
    const slope = cages.find((q) => q.startTick === 900)
    expect(slope).toMatchObject({ endTick: 1020, x1: right(67), x1End: right(72) })
    expect(slope?.x0).toBe(left(60))
    const last = cages.find((q) => q.endTick === 4 * BEAT && q.spanStart === 0)
    expect(last?.x1End).toBe(right(72))
  })

  it('eases the comfortable position over an eighth of a beat at a reshape', () => {
    const at = (tick: number) => cages.find((q) => q.startTick <= tick && q.endTick > tick)
    expect(at(0)?.inner[0]).toBe(left(60))
    // From an eighth of a beat before the reshape to an eighth after.
    expect(at(2 * BEAT - 60)?.inner[0]).toBe(left(60))
    expect(at(2 * BEAT + 60)?.inner[0]).toBe(left(62))
    // The slice across the reshape eases from one to the other.
    expect(at(2 * BEAT)).toMatchObject({ startTick: 900, endTick: 1020 })
    expect([at(2 * BEAT)?.inner[0], at(2 * BEAT)?.inner[2]]).toEqual([left(60), left(62)])
  })

  it('marks rests as carried', () => {
    expect(cages.filter((q) => q.carried).every((q) => q.startTick >= 3 * BEAT)).toBe(true)
    expect(cages.some((q) => q.carried)).toBe(true)
  })

  it('draws the move as a ribbon from the outline it leaves to the next', () => {
    const ribbon = quads.find((q) => q.kind === 'ribbon')
    expect(ribbon).toMatchObject({
      startTick: 4 * BEAT,
      endTick: 5 * BEAT,
      x0: left(60),
      x1: right(72),
      x0End: left(72),
      x1End: right(79),
    })
  })

  it('draws no ribbon for a move with no free time; the outlines meet with one border', () => {
    const box = (lo: number, hi: number, start: number, end: number) => ({
      hand: 'right' as const,
      start,
      end,
      lo: [
        { tick: start, key: lo },
        { tick: end, key: lo },
      ],
      hi: [
        { tick: start, key: hi },
        { tick: end, key: hi },
      ],
    })
    const meeting: RollingCages = {
      ...plan,
      positions: [],
      rests: [],
      overlaps: [],
      outlines: [box(60, 67, 0, 2 * BEAT), box(64, 72, 2 * BEAT, 4 * BEAT)],
      moves: [
        {
          hand: 'right',
          from: { lo: 60, hi: 67 },
          to: { lo: 64, hi: 72 },
          start: 2 * BEAT,
          end: 2 * BEAT,
        },
      ],
    }
    const out = rollingCageQuads(meeting, 'right', () => BEAT)
    expect(out.filter((q) => q.kind === 'ribbon')).toEqual([])
    const first = out.find((q) => q.startTick === 0)
    const second = out.find((q) => q.startTick === 2 * BEAT)
    // The first outline's end is closed in full; the second leaves that stretch out.
    expect(first).toMatchObject({ openEnd: false })
    expect(first?.endGap).toBeUndefined()
    expect(second).toMatchObject({ openStart: false, startGap: [left(60), right(67)] })
  })

  it('borders a step of an edge along the step only, on the wider side', () => {
    const stepped: RollingCages = {
      ...plan,
      positions: [],
      rests: [],
      overlaps: [],
      moves: [],
      outlines: [
        {
          hand: 'right',
          start: 0,
          end: 2 * BEAT,
          lo: [
            { tick: 0, key: 64 },
            { tick: BEAT, key: 64 },
            { tick: BEAT, key: 60 },
            { tick: 2 * BEAT, key: 60 },
          ],
          hi: [
            { tick: 0, key: 72 },
            { tick: BEAT, key: 72 },
            { tick: BEAT, key: 69 },
            { tick: 2 * BEAT, key: 69 },
          ],
        },
      ],
    }
    const [a, b] = rollingCageQuads(stepped, 'right', () => BEAT)
    // Low edge out at beat 1 (60 from 64): the later slice draws it; high edge in (69 from 72):
    // the earlier one does.
    expect(b?.startGap).toEqual([left(64), 1e4])
    expect(a?.endGap).toEqual([-1e4, right(69)])
  })

  it('draws shared keys with the right hand only', () => {
    expect(quads.filter((q) => q.kind === 'shared')).toHaveLength(1)
    expect(rollingCageQuads(plan, 'left', () => BEAT)).toEqual([])
  })
})
