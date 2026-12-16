// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { calibrate } from './calibrate'

const CLICKS = Array.from({ length: 8 }, (_, i) => 1 + (i * 60) / 90)
const taps = (delaysMs: readonly number[]) =>
  delaysMs.map((d, i) => (CLICKS[i] as number) + d / 1000)

describe('calibrate', () => {
  it('takes the middle of the taps after the first two', () => {
    expect(calibrate(CLICKS, taps([300, -200, 10, 14, 12, 30, 8, 20]))).toEqual({
      ok: true,
      offsetMs: 13,
      spreadMs: 17,
    })
  })

  it('may be negative: a player ahead of the click', () => {
    expect(calibrate(CLICKS, taps([0, 0, -20, -24, -22, -20, -18, -26]))).toMatchObject({
      ok: true,
      offsetMs: -21,
    })
  })

  it('asks for another try when a tap is more than 40 ms from the middle', () => {
    expect(calibrate(CLICKS, taps([0, 0, 10, 10, 10, 10, 10, 51]))).toEqual({
      ok: false,
      reason: 'uneven',
      spreadMs: 41,
    })
    expect(calibrate(CLICKS, taps([0, 0, 10, 10, 10, 10, 10, 50])).ok).toBe(true)
  })

  it('asks for another try when a click got no tap, whatever the extra ones', () => {
    const seven = taps([0, 0, 0, 0, 0, 0, 0])
    expect(calibrate(CLICKS, seven)).toEqual({ ok: false, reason: 'missed' })
    expect(calibrate(CLICKS, [])).toEqual({ ok: false, reason: 'missed' })
    // Two taps on one click: the nearer counts.
    expect(calibrate(CLICKS, [...taps([0, 0, 5, 5, 5, 5, 5, 5]), 2.6])).toMatchObject({ ok: true })
  })

  it('refuses a delay out of range', () => {
    expect(calibrate(CLICKS, taps([0, 0, 230, 230, 230, 230, 230, 230]))).toEqual({
      ok: false,
      reason: 'range',
      spreadMs: 0,
    })
  })
})
