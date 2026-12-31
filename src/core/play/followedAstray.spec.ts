import { describe, expect, it } from 'vitest'

import type { ExpectedNote } from './ExpectedNote'
import { followedAstray } from './followedAstray'
import { pairInOrder } from './pairInOrder'

describe('pairing by the order of the pitches', () => {
  it('skips what was left out and what was added', () => {
    expect(pairInOrder([60, 62, 64, 65], [60, 61, 64, 65])).toEqual([
      [0, 0],
      [2, 2],
      [3, 3],
    ])
    expect(pairInOrder([60], [])).toEqual([])
  })
})

describe('followed astray', () => {
  const BEAT = 500
  // A phrase of eight notes, written four times: 4 s each.
  const PHRASE = [60, 64, 67, 72, 71, 67, 65, 62]
  const notes = Array.from({ length: 32 }, (_, i): ExpectedNote => {
    const ms = i * BEAT
    const midi = PHRASE[i % 8] as number
    return { note: i, pass: 0, midi, atMs: ms, songMs: ms, earlyMs: 125, lateMs: 125, other: false }
  })
  const playedAt = (at: (i: number) => number) =>
    notes.map(({ midi }, i) => ({ midi, atMs: at(i) }))
  /** Each press matched with the note `by` further on. */
  const matchedBy = (by: number, from = 0) =>
    new Map(
      notes.flatMap((_, i) => {
        const note = notes[i >= from ? i + by : i]
        return note === undefined ? [] : [[i, note] as const]
      }),
    )

  it('not when each press has its own note, however the player hurries and waits', () => {
    const uneven = playedAt((i) => i * 380 + 700 * Math.floor(i / 6))
    expect(followedAstray(notes, uneven, matchedBy(0), BEAT)).toBe(false)
  })

  it('when the presses were given to the repeat of their phrase', () => {
    // 3.5 s late: half a second ahead of the next phrase, which has the same notes.
    const late = playedAt((i) => i * BEAT + 3500)
    expect(followedAstray(notes, late, matchedBy(8), BEAT)).toBe(true)
  })

  it('when that happened halfway', () => {
    const played = playedAt((i) => i * BEAT)
    expect(followedAstray(notes, played, matchedBy(8, 16), BEAT)).toBe(true)
  })

  it('not over a note or two, nor over the same key a beat away', () => {
    const played = playedAt((i) => i * BEAT)
    expect(followedAstray(notes, played, matchedBy(8, 22), BEAT)).toBe(false)
    expect(followedAstray(notes, played, matchedBy(1), BEAT)).toBe(false)
  })

  it('says nothing if hardly any of the song is in what was played', () => {
    const other = notes.map((_, i) => ({ midi: 30 + (i % 3), atMs: i * BEAT }))
    expect(followedAstray(notes, other, matchedBy(8), BEAT)).toBe(false)
  })
})
