// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { countsForTempo } from '../stats/countsForTempo'
import { withKeyboard } from '../stats/withKeyboard'
import { handsDecide } from './handsDecide'
import type { Passage } from './Passage'
import { passageBookmarkName } from './passageBookmarkName'
import { passageLabel } from './passageLabel'

const BARS = { startBar: 17, endBar: 32 }

describe('the display rule', () => {
  it('song, then bars, the bookmark in brackets, the hands only when asked', () => {
    const p = { loop: BARS, hands: 'right' } as const
    expect(passageLabel(p)).toBe('Bars 17–32')
    expect(passageLabel({ loop: null, hands: 'both' })).toBe('Full song')
    expect(
      passageLabel(p, { songTitle: 'Minuet in G', bookmarkName: 'B section', hands: true }),
    ).toBe('Minuet in G · Bars 17–32 (B section) · right hand')
  })

  it('names the hands only where two passages share the song and bars', () => {
    const at = (hands: Passage['hands'], songId = 'a', loop: Passage['loop'] = BARS): Passage => ({
      songId,
      loop,
      hands,
    })
    const needed = handsDecide([at('right'), at('both'), at('left', 'b'), at('both', 'a', null)])
    expect(needed(at('right'))).toBe(true)
    expect(needed(at('both'))).toBe(true)
    expect(needed(at('left', 'b'))).toBe(false)
    expect(needed(at('both', 'a', null))).toBe(false)
  })

  it("takes the last record's bookmark, never Full song, another setup or a made-up name", () => {
    const marks = new Map([
      ['b1', { name: 'B section', autoName: false }],
      ['b2', { name: 'Bars 1–4 · 85%', autoName: true }],
    ])
    const name = (...ids: (string | null)[]) =>
      passageBookmarkName(
        ids.map((bookmarkId, startedAt) => ({ bookmarkId, startedAt })),
        (id) => marks.get(id),
      )
    expect(name('b2', 'b1')).toBe('B section')
    expect(name('b1', 'b2')).toBeNull()
    expect(name('b1', 'full:song')).toBeNull()
    expect(name('b1', null)).toBeNull()
    expect(name('gone')).toBeNull()
  })

  it('with the keyboard, a tempo counts only with a time through kept', () => {
    expect(countsForTempo({})).toBe(true)
    expect(countsForTempo({ keptLoops: 0 })).toBe(false)
    expect(countsForTempo({ keptLoops: 2 })).toBe(true)
    expect(withKeyboard({ practising: 'both' })).toBe(true)
    expect(withKeyboard({})).toBe(false)
  })
})
