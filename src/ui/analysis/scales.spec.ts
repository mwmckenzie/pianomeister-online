import { describe, expect, it } from 'vitest'

import { fitTexts } from './fitTexts'
import { niceTop } from './niceTop'
import { signedMs } from './signedMs'
import { timingRange } from './timingRange'

describe('a timing scale', () => {
  it('is at least as wide as asked, with 0 on it', () => {
    expect(timingRange([], 200)).toEqual({ lo: -200, hi: 200, ticks: [-200, -100, 0, 100, 200] })
    expect(timingRange([5, -12], 200).lo).toBe(-200)
  })

  it('holds every press of someone far ahead', () => {
    const values = Array.from({ length: 200 }, (_, i) => -20 * i)
    const { lo, hi, ticks } = timingRange(values, 200)
    expect(lo).toBeLessThanOrEqual(-3980)
    expect(hi).toBeGreaterThanOrEqual(200)
    expect(ticks).toContain(0)
    expect(ticks.length).toBeLessThanOrEqual(8)
  })

  it('leaves a wild one off rather than squeezing the rest', () => {
    const values = [...Array.from({ length: 300 }, (_, i) => (i % 100) - 50), 4000]
    expect(timingRange(values, 200).hi).toBe(200)
  })
})

it('round tops hold the value', () => {
  for (const v of [0.3, 7.3, 47, 98, 106, 683, 895, 1186, 4600])
    expect(niceTop(v)).toBeGreaterThanOrEqual(v)
  expect(niceTop(683)).toBe(700)
})

it('signed times', () => {
  expect([-100, 0, 1000, 2500].map(signedMs)).toEqual(['−100 ms', '0 ms', '+1 s', '+2.5 s'])
})

describe('fitting texts into boxes', () => {
  const width = (text: string) => text.length
  const wordings = ['388 ms early, ±250', '388 ms early', '−388 ms']
  it('takes the longest that fits, alike in boxes alike', () => {
    expect(
      fitTexts(
        [
          { wordings, room: 12 },
          { wordings: ['1015 ms early, ±9', '1015 ms early', '−1015 ms'], room: 12 },
        ],
        width,
      ),
    ).toEqual(['−388 ms', '−1015 ms'])
  })
  it('shortens further in a small box, down to nothing', () => {
    expect(
      fitTexts(
        [
          { wordings, room: 30 },
          { wordings: ['not enough', '–'], room: 3 },
          { wordings, room: 3 },
        ],
        width,
      ),
    ).toEqual(['388 ms early, ±250', '–', ''])
  })
})
