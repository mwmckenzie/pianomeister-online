// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { cageOutlines } from './cageOutlines'
import type { HandPosition } from './HandPosition'
import type { PlannerNote } from './PlannerNote'

const BEAT = 480
const n = (midi: number, from: number, to: number): PlannerNote => ({
  midi,
  startTick: from * BEAT,
  endTick: to * BEAT,
})
const position = (lo: number, hi: number, from: number, to: number): HandPosition => ({
  hand: 'right',
  lo,
  hi,
  start: from * BEAT,
  end: to * BEAT,
  stretched: false,
})
const time = {
  beat: () => BEAT,
  beatTicks: (from: number, to: number) => {
    const out: number[] = []
    for (let t = Math.ceil(from / BEAT) * BEAT; t < to; t += BEAT) out.push(t)
    return out
  },
}
const outline = (positions: HandPosition[], notes: PlannerNote[]) =>
  cageOutlines('right', positions, [], [], notes, () => Infinity, time)

describe('cageOutlines', () => {
  it('bulges for a brief reach and holds it for its beat, with short slopes either side', () => {
    const [o] = outline([position(60, 67, 0, 4)], [n(64, 0, 4), n(72, 1.25, 1.5)])
    expect(o?.lo).toEqual([
      { tick: 0, key: 60 },
      { tick: 4 * BEAT, key: 60 },
    ])
    // The beat holds wide from its line (an eighth of a beat of slope each side).
    expect(o?.hi).toEqual([
      { tick: 0, key: 67 },
      { tick: 420, key: 67 },
      { tick: 540, key: 72 },
      { tick: 900, key: 72 },
      { tick: 1020, key: 67 },
      { tick: 4 * BEAT, key: 67 },
    ])
  })

  it('stays out over a beat between two reaches (out and back within a beat)', () => {
    const [o] = outline([position(60, 67, 0, 4)], [n(64, 0, 4), n(72, 0.5, 0.75), n(72, 2.25, 2.5)])
    expect(Math.max(...(o?.hi ?? []).map((p) => p.key))).toBe(72)
    // No point at 67 between the two reaches.
    const between = (o?.hi ?? []).filter((p) => p.tick > BEAT && p.tick < 2 * BEAT)
    expect(between.every((p) => p.key === 72)).toBe(true)
  })

  it('starts a new outline at each move', () => {
    const out = cageOutlines(
      'right',
      [position(60, 67, 0, 2), position(72, 79, 2, 4)],
      [
        {
          hand: 'right',
          from: { lo: 60, hi: 67 },
          to: { lo: 72, hi: 79 },
          start: 2 * BEAT,
          end: 2 * BEAT,
        },
      ],
      [],
      [n(62, 0, 2), n(74, 2, 4)],
      () => Infinity,
      time,
    )
    expect(out.map((o) => [o.start / BEAT, o.end / BEAT])).toEqual([
      [0, 2],
      [2, 4],
    ])
  })
})
