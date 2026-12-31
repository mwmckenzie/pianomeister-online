// @vitest-environment node
import { expect, it } from 'vitest'

import { isCalibrated } from './isCalibrated'

const picked = { key: 'Kawai|NV10S', name: 'NV10S' }
const calibrated = { key: picked.key, offsetMs: 50, spreadMs: 7, at: 1 }

it('needs a calibration of the picked keyboard, with its offset still set', () => {
  expect(isCalibrated({ picked, calibrated: null }, 50)).toBe(false)
  expect(isCalibrated({ picked, calibrated }, 50)).toBe(true)
  // Changed by hand since.
  expect(isCalibrated({ picked, calibrated }, 40)).toBe(true)
  expect(isCalibrated({ picked: null, calibrated }, 50)).toBe(false)
  expect(isCalibrated({ picked: { key: 'other', name: 'Other' }, calibrated }, 50)).toBe(false)
})

it('a reset offset is no calibration, a measured 0 is', () => {
  expect(isCalibrated({ picked, calibrated }, 0)).toBe(false)
  expect(isCalibrated({ picked, calibrated: { ...calibrated, offsetMs: 0 } }, 0)).toBe(true)
})
