// @vitest-environment node
import { expect, it } from 'vitest'

import { NO_MIDI_PREFS, readMidiPrefs } from './MidiPrefs'

it('reads stored preferences, and ignores what is malformed', () => {
  const stored = {
    picked: { key: 'Kawai|NV10S', name: 'NV10S' },
    answered: ['Kawai|NV10S'],
    calibrated: { key: 'Kawai|NV10S', offsetMs: 12, spreadMs: 9, at: 5 },
  }
  expect(readMidiPrefs(JSON.parse(JSON.stringify(stored)))).toEqual(stored)
  for (const raw of [null, undefined, 'x', 3, []]) expect(readMidiPrefs(raw)).toEqual(NO_MIDI_PREFS)
  expect(
    readMidiPrefs({ picked: { key: 4 }, answered: ['a', 5], calibrated: { offsetMs: 'x' } }),
  ).toEqual({
    picked: null,
    answered: ['a'],
    calibrated: null,
  })
})

it("takes milestone 17's calibration for the picked keyboard's", () => {
  const picked = { key: 'Kawai|NV10S', name: 'NV10S' }
  const calibrated = { offsetMs: 12, spreadMs: 9 }
  expect(readMidiPrefs({ picked, calibrated }).calibrated).toEqual({
    key: picked.key,
    offsetMs: 12,
    spreadMs: 9,
    at: 0,
  })
  expect(readMidiPrefs({ calibrated }).calibrated).toBeNull()
})
