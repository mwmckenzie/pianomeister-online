// @vitest-environment node
import { describe, expect, it } from 'vitest'

import type { Bookmark } from './Bookmark'
import { stepBookmark } from './stepBookmark'

const BARS = { first: 1, last: 64 }
function mark(id: string, startBar: number, endBar: number, createdAt = 1): Bookmark {
  return {
    id,
    profileId: 'p',
    songId: 's',
    name: id,
    autoName: false,
    config: {
      loop: { startBar, endBar },
      tempoPercent: 100,
      handAudio: { right: 'on', left: 'on' },
      preRollBeats: 0,
      preRollMode: 'muted',
      metronomeMode: 'off',
    },
    createdAt,
    updatedAt: createdAt,
  }
}
// Saved in another order than the bars'.
const MARKS = [mark('c', 17, 32), mark('a', 1, 4), mark('d', 40, 44), mark('b', 17, 20)]
const on = (bookmarkId: string) => ({ bookmarkId, loop: null })
const off = (startBar: number | null) => ({
  bookmarkId: null,
  loop: startBar === null ? null : { startBar, endBar: 64 },
})
const step = (place: Parameters<typeof stepBookmark>[1], direction: -1 | 1) =>
  stepBookmark(MARKS, place, direction, BARS)?.id ?? null

describe('stepBookmark', () => {
  it('goes by start bar, then end bar, and stops at both ends', () => {
    expect(step(on('a'), 1)).toBe('b')
    expect(step(on('b'), 1)).toBe('c')
    expect(step(on('c'), 1)).toBe('d')
    expect(step(on('d'), 1)).toBeNull()
    expect(step(on('d'), -1)).toBe('c')
    expect(step(on('a'), -1)).toBeNull()
  })

  it('tells the same bars apart by age', () => {
    const same = [mark('newer', 5, 8, 2), mark('older', 5, 8, 1)]
    expect(stepBookmark(same, on('older'), 1, BARS)?.id).toBe('newer')
    expect(stepBookmark(same, on('newer'), -1, BARS)?.id).toBe('older')
  })

  it('from a setup that matches none, goes by the loop start', () => {
    expect(step(off(10), 1)).toBe('b')
    expect(step(off(10), -1)).toBe('a')
    // One that starts on the same bar is neither after nor before.
    expect(step(off(17), 1)).toBe('d')
    expect(step(off(17), -1)).toBe('a')
    expect(step(off(50), 1)).toBeNull()
    expect(step(off(1), -1)).toBeNull()
  })

  it('from the whole song, starts at the first bookmark, one at bar 1 included', () => {
    expect(step(off(null), 1)).toBe('a')
    expect(step(off(null), -1)).toBeNull()
  })

  it('uses the bars as they load (a range past a shortened song)', () => {
    const marks = [mark('far', 90, 99), mark('near', 60, 64)]
    const short = { first: 1, last: 62 }
    expect(stepBookmark(marks, on('near'), 1, short)?.id).toBe('far')
    expect(stepBookmark([], off(null), 1, short)).toBeNull()
  })
})
