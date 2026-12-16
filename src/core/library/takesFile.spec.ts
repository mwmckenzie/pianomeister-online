// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { makeTake } from '../testing/makeTake'
import { readTakes, writeTakes } from './takesFile'

const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

describe('takes in a backup', () => {
  it('round-trips rows and bytes', () => {
    const takes = [
      makeTake({ id: 'a' }),
      makeTake({ id: 'c', youPlay: 'none' }),
      makeTake({ id: 'b', loop: null, bookmarkId: null, hands: new Uint8Array() }),
    ]
    const { rows, bytes } = writeTakes(takes)
    expect(readTakes(json(rows), bytes)).toEqual(takes)
  })

  it('leaves out what is malformed, and everything without its bytes', () => {
    const { rows, bytes } = writeTakes([makeTake({ id: 'a' })])
    const [row] = json(rows) as Record<string, unknown>[]
    const bad = [
      { ...row, id: '' },
      { ...row, youPlay: 'neither' },
      { ...row, input: [0, 999] },
      { ...row, input: [1, 3] },
      { ...row, anchors: [] },
      { ...row, anchors: [{ at: 0, songSec: 0, rate: 0, reason: 'start' }] },
      { ...row, loop: { startBar: 'x' } },
      null,
    ]
    expect(readTakes(bad, bytes)).toEqual([])
    expect(readTakes(json(rows), undefined)).toEqual([])
    expect(readTakes(undefined, bytes)).toEqual([])
  })
})
