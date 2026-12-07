// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { BarMap } from '../../timing/BarMap'
import { handRests } from './handRests'

const BAR = 1920
const bars = BarMap.fromSong(
  {
    ppq: 480,
    durationTicks: 8 * BAR,
    timeSignatureEvents: [{ tick: 0, numerator: 4, denominator: 4 }],
  },
  null,
)

describe('handRests', () => {
  it('marks whole bars without a note inside a position, joined', () => {
    const position = { hand: 'right' as const, lo: 60, hi: 65, start: 0, end: 5 * BAR }
    const notes = [
      { midi: 60, startTick: 0, endTick: 480 },
      { midi: 62, startTick: 4 * BAR, endTick: 4 * BAR + 480 },
    ]
    expect(handRests([{ ...position, stretched: false }], notes, bars)).toEqual([
      { hand: 'right', start: BAR, end: 4 * BAR },
    ])
  })
})
