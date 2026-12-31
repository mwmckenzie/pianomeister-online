// @vitest-environment node
import { expect, it } from 'vitest'

import { unitsPerMeterBeat } from './unitsPerMeterBeat'

it.each([
  [4, 4, 1],
  [3, 4, 1],
  [3, 8, 1],
  [2, 2, 1],
  [5, 8, 1],
  [6, 8, 3],
  [9, 8, 3],
  [12, 8, 3],
  [6, 4, 3],
])('%i/%i', (numerator, denominator, units) => {
  expect(unitsPerMeterBeat({ numerator, denominator })).toBe(units)
})
