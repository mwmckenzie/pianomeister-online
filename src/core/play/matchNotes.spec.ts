// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { matchNotes } from './matchNotes'

const keys = (...list: [midi: number, atMs: number][]) =>
  list.map(([midi, atMs]) => ({ midi, atMs }))

/** With a window of 200 ms either way. */
const notes = (...list: [midi: number, atMs: number][]) =>
  keys(...list).map((k) => ({ ...k, earlyMs: 200, lateMs: 200 }))

describe('matchNotes', () => {
  it('pairs by pitch within the window, either way', () => {
    const result = matchNotes(
      notes([60, 1000], [64, 1000], [67, 1000]),
      keys([60, 800], [64, 1200], [67, 1201]),
    )
    expect(result.matches).toEqual([
      { expected: 0, played: 0, offsetMs: -200 },
      { expected: 1, played: 1, offsetMs: 200 },
    ])
    expect(result.missed).toEqual([2])
    expect(result.extra).toEqual([2])
  })

  it('is one to one: a double strike leaves the further press over', () => {
    const result = matchNotes(notes([60, 1000]), keys([60, 950], [60, 1010]))
    expect(result.matches).toEqual([{ expected: 0, played: 1, offsetMs: 10 }])
    expect(result.extra).toEqual([0])
  })

  it('gives quick repeats their own notes, the smallest offsets first', () => {
    const result = matchNotes(
      notes([60, 1000], [60, 1150], [60, 1300]),
      keys([60, 1040], [60, 1190], [60, 1340]),
    )
    expect(result.matches.map((m) => [m.expected, m.played, m.offsetMs])).toEqual([
      [0, 0, 40],
      [1, 1, 40],
      [2, 2, 40],
    ])
  })

  it('takes a wrong pitch for an extra note and a missed one', () => {
    const result = matchNotes(notes([60, 1000]), keys([61, 1000]))
    expect(result).toEqual({ matches: [], missed: [0], extra: [0] })
  })

  it("keeps to each note's own window, and prefers a note being practised at the same distance", () => {
    const narrow = { midi: 60, atMs: 1000, earlyMs: 50, lateMs: 120 }
    expect(matchNotes([narrow], keys([60, 940])).matches).toEqual([])
    expect(matchNotes([narrow], keys([60, 1110])).matches).toHaveLength(1)
    const [own] = notes([60, 1000])
    if (own === undefined) throw new Error('no note')
    const result = matchNotes([{ ...own, other: true }, own], keys([60, 1010]))
    expect(result.matches.map((m) => m.expected)).toEqual([1])
  })
})
