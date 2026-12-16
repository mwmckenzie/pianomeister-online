// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { calibrate } from './calibrate'

const NOTES = Array.from({ length: 12 }, (_, i) => 1 + (i * 60) / 90)
/** Presses for the notes from the first on; the first four are practice. */
const presses = (delaysMs: readonly number[]) =>
  delaysMs.map((d, i) => (NOTES[i] as number) + d / 1000)
const after = (delaysMs: readonly number[]) => presses([300, -200, 0, 90, ...delaysMs])

describe('calibrate', () => {
  it('takes the median of the presses after the practice, without the worst of them', () => {
    // The median is 13, so 35 goes; then the median is 12.
    expect(calibrate(NOTES, after([12, 10, 14, 35, 8, 20, 11, 16]))).toEqual({
      ok: true,
      offsetMs: 12,
      spreadMs: 8,
      pressesMs: [12, 10, 14, 35, 8, 20, 11, 16],
      leftOut: 3,
      middleMs: 12,
    })
  })

  it('may be negative: a player ahead of the note', () => {
    expect(calibrate(NOTES, after([-20, -24, -22, -20, -18, -20, -20, -26]))).toMatchObject({
      ok: true,
      offsetMs: -20,
    })
  })

  it('forgives one slip, however far, but not two', () => {
    expect(calibrate(NOTES, after([10, 10, 10, 10, 10, 10, 10, 250]))).toMatchObject({
      ok: true,
      offsetMs: 10,
      spreadMs: 0,
      leftOut: 7,
    })
    expect(calibrate(NOTES, after([10, 10, 10, 10, 10, 10, 51, 250]))).toMatchObject({
      ok: false,
      reason: 'uneven',
      spreadMs: 41,
      middleMs: 10,
    })
    expect(calibrate(NOTES, after([10, 10, 10, 10, 10, 10, 50, 250])).ok).toBe(true)
  })

  it('asks for another try when a note got no press, and says which', () => {
    expect(calibrate(NOTES, after([5, 5, 5, 5, 5, 5, 5]))).toEqual({
      ok: false,
      reason: 'missed',
      pressesMs: [5, 5, 5, 5, 5, 5, 5, null],
      leftOut: null,
      middleMs: null,
    })
    expect(calibrate(NOTES, [])).toMatchObject({ ok: false, reason: 'missed' })
  })

  it('needs none for the practice notes, and counts the nearer of two presses', () => {
    const counted = after([5, 5, 5, 5, 5, 5, 5, 5]).slice(4)
    expect(calibrate(NOTES, [...counted, (NOTES[6] as number) + 0.2])).toMatchObject({
      ok: true,
      offsetMs: 5,
    })
  })

  it('refuses a delay out of range', () => {
    expect(calibrate(NOTES, after([230, 230, 230, 230, 230, 230, 230, 230]))).toMatchObject({
      ok: false,
      reason: 'range',
      spreadMs: 0,
    })
  })
})
