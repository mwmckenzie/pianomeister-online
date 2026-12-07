// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { outlineSpans } from './outlineSpans'

describe('outlineSpans', () => {
  it('cuts an outline at every corner of either edge, sloped where an edge slopes', () => {
    const spans = outlineSpans({
      hand: 'right',
      start: 0,
      end: 200,
      lo: [
        { tick: 0, key: 60 },
        { tick: 200, key: 60 },
      ],
      hi: [
        { tick: 0, key: 67 },
        { tick: 90, key: 67 },
        { tick: 110, key: 72 },
        { tick: 200, key: 72 },
      ],
    })
    expect(spans).toEqual([
      { lo: 60, hi: 67, start: 0, end: 90, toLo: 60, toHi: 67 },
      { lo: 60, hi: 67, start: 90, end: 110, toLo: 60, toHi: 72 },
      { lo: 60, hi: 72, start: 110, end: 200, toLo: 60, toHi: 72 },
    ])
  })
})
