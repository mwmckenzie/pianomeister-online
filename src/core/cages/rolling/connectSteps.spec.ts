// @vitest-environment node
import { describe, expect, it } from 'vitest'

import type { CageOutline } from './CageOutline'
import { connectSteps } from './connectSteps'

const edge = (...points: [number, number][]) => points.map(([tick, key]) => ({ tick, key }))
const outline = (lo: [number, number][], hi: [number, number][]): CageOutline => ({
  hand: 'left',
  start: 0,
  end: 30,
  lo: edge(...lo),
  hi: edge(...hi),
})

describe('connectSteps', () => {
  it('brings a part carved above the rest down to touch it, both ways: one shape', () => {
    // 56–68, then only 74 (the hand reaching over the other's), then 57–68 again.
    const out = connectSteps(
      outline(
        [
          [0, 56],
          [10, 56],
          [10, 74],
          [20, 74],
          [20, 57],
          [30, 57],
        ],
        [
          [0, 68],
          [10, 68],
          [10, 74],
          [20, 74],
          [20, 68],
          [30, 68],
        ],
      ),
    )
    expect(out.lo).toEqual(edge([0, 56], [10, 56], [10, 68], [20, 68], [20, 57], [30, 57]))
  })

  it('leaves an outline whose steps still share keys as it is', () => {
    const o = outline(
      [
        [0, 56],
        [10, 56],
        [10, 60],
        [30, 60],
      ],
      [
        [0, 64],
        [30, 64],
      ],
    )
    expect(connectSteps(o)).toBe(o)
  })
})
