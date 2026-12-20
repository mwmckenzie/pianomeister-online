// @vitest-environment node
import { expect, it } from 'vitest'

import { playingAlongLine } from './playingAlongLine'

it.each([
  ['both', false, false, null],
  ['both', false, true, 'Calibrate to start recording'],
  ['both', true, false, 'Practising both hands · silenced'],
  ['right', false, false, 'Practising right hand'],
  ['right', true, false, 'Practising right hand · silenced'],
  ['left', true, true, 'Left hand silenced · calibrate to record'],
  ['right', false, true, 'Practising right hand · calibrate to record'],
] as const)('%s, silenced %s, to calibrate %s', (practising, silenced, needsCalibration, line) => {
  expect(playingAlongLine({ practising, silenced, needsCalibration })).toBe(line)
})
