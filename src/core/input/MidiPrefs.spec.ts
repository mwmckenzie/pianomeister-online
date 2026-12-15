// @vitest-environment node
import { expect, it } from 'vitest'

import { NO_MIDI_PREFS, readMidiPrefs } from './MidiPrefs'

it('reads stored preferences, and ignores what is malformed', () => {
  const stored = { picked: { key: 'Kawai|NV10S', name: 'NV10S' }, answered: ['Kawai|NV10S'] }
  expect(readMidiPrefs(JSON.parse(JSON.stringify(stored)))).toEqual(stored)
  for (const raw of [null, undefined, 'x', 3, []]) expect(readMidiPrefs(raw)).toEqual(NO_MIDI_PREFS)
  expect(readMidiPrefs({ picked: { key: 4 }, answered: ['a', 5] })).toEqual({
    picked: null,
    answered: ['a'],
  })
})
