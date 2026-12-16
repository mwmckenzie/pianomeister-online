// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { mulberry32 } from '../bench/mulberry32'
import { packTakeInput } from './packTakeInput'
import { TAKE_UNITS_PER_MS, type TakeInput } from './TakeInput'
import { unpackTakeInput } from './unpackTakeInput'

/** Five dense minutes: 12 notes a second, held 0.1–0.7 s, and 4 pedal changes a second. */
function denseTake(): TakeInput {
  const random = mulberry32(17)
  const ms = (value: number) => Math.round(value * TAKE_UNITS_PER_MS)
  let t = 0
  const notes = Array.from({ length: 3600 }, () => {
    t += random() * 2 * (300_000 / 3600)
    const held = 100 + random() * 600
    return {
      midi: 21 + Math.floor(random() * 88),
      velocity: 1 + Math.floor(random() * 127),
      on: ms(t),
      off: ms(t) + ms(held),
    }
  })
  const pedals = Array.from({ length: 1200 }, (_, i) => ({
    at: ms(i * 250 + random() * 200),
    value: i % 2 === 0 ? 127 : Math.floor(random() * 60),
  }))
  return { notes, pedals }
}

describe('packTakeInput', () => {
  it('gives back exactly what was played', () => {
    const take = denseTake()
    expect(unpackTakeInput(packTakeInput(take))).toEqual(take)
  })

  it('keeps dense playing to about 30 KB for 5 minutes', () => {
    const take = denseTake()
    const all = packTakeInput(take).length
    const notes = packTakeInput({ ...take, pedals: [] }).length
    const perNote = notes / take.notes.length
    const perPedal = (all - notes) / take.pedals.length
    console.info(
      `packed take: ${all} B, ${perNote.toFixed(2)} B per note, ${perPedal.toFixed(2)} B per pedal change`,
    )
    expect(perNote).toBeLessThanOrEqual(7)
    expect(perPedal).toBeLessThanOrEqual(4)
    expect(all).toBeLessThan(30 * 1024)
  })

  it('keeps chords, long gaps, notes never released and notes released at once', () => {
    const take: TakeInput = {
      notes: [
        { midi: 60, velocity: 1, on: 0, off: 0 },
        { midi: 64, velocity: 127, on: 0, off: null },
        // Over three hours in: past 32-bit shifts' reach in units of 0.1 ms, were they used.
        { midi: 0, velocity: 5, on: 5_000_000_000, off: 5_000_000_001 },
      ],
      pedals: [],
    }
    expect(unpackTakeInput(packTakeInput(take))).toEqual(take)
    const empty = { notes: [], pedals: [] }
    expect(unpackTakeInput(packTakeInput(empty))).toEqual(empty)
  })

  it('stores the pedal as changes only', () => {
    const pedals = [0, 10, 20, 30].map((at, i) => ({ at, value: [127, 127, 0, 0][i] as number }))
    expect(unpackTakeInput(packTakeInput({ notes: [], pedals })).pedals).toEqual([
      { at: 0, value: 127 },
      { at: 20, value: 0 },
    ])
  })

  it('refuses times that are out of order or not whole, and bytes it cannot read', () => {
    const note = (on: number) => ({ midi: 60, velocity: 60, on, off: null })
    expect(() => packTakeInput({ notes: [note(5), note(4)], pedals: [] })).toThrow(RangeError)
    expect(() => packTakeInput({ notes: [note(0.5)], pedals: [] })).toThrow(RangeError)
    const bytes = packTakeInput({ notes: [note(5)], pedals: [] })
    expect(() => unpackTakeInput(bytes.slice(0, -1))).toThrow('cut short')
    expect(() => unpackTakeInput(Uint8Array.from([...bytes, 0]))).toThrow('left over')
    expect(() => unpackTakeInput(Uint8Array.from([99]))).toThrow('version')
  })
})
