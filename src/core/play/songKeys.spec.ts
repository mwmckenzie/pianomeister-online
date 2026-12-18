// @vitest-environment node
import { expect, it } from 'vitest'

import { BarMap } from '../timing/BarMap'
import { TempoMap } from '../timing/TempoMap'
import { songKeys } from './songKeys'

const PPQ = 480
const meter = (numerator: number, denominator: number) =>
  BarMap.fromSong(
    { ppq: PPQ, durationTicks: 9600, timeSignatureEvents: [{ tick: 0, numerator, denominator }] },
    null,
  )

it.each([
  // At 120 a quarter is half a second.
  [4, 4, 0.5],
  [3, 8, 0.25],
  [6, 8, 0.75],
  [2, 2, 1],
])("the beat of %i/%i is the meter's", (numerator, denominator, beatSec) => {
  const notes = [{ midi: 60, hand: 'right' as const, startTick: 240 }]
  expect(songKeys(notes, meter(numerator, denominator), new TempoMap(PPQ, []))).toEqual([
    { midi: 60, hand: 'right', startSec: 0.25, beatSec },
  ])
})
