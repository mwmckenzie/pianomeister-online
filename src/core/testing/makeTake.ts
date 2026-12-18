import { packTakeInput } from '../play/packTakeInput'
import type { Take } from '../play/Take'

/** A take for tests: one note, with a wrap; override what the test cares about. */
export function makeTake(fields: Partial<Take> & { readonly id: string }): Take {
  return {
    profileId: 'default',
    songId: 'song',
    bookmarkId: 'full:song',
    startedAt: 0,
    practising: 'right',
    tempoPercent: 80,
    loop: { startBar: 1, endBar: 2 },
    hands: new Uint8Array([9, 1]),
    inputOffsetMs: 12,
    anchors: [
      { at: 5000, songSec: 0, rate: 0.8, reason: 'start', countInEnd: null },
      { at: 55_000, songSec: 0, rate: 0.8, reason: 'wrap', countInEnd: 0.5 },
    ],
    end: 90_000,
    noteCount: 1,
    input: packTakeInput({ notes: [{ midi: 60, velocity: 80, on: 5100, off: 6000 }], pedals: [] }),
    ...fields,
  }
}
