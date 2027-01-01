// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { applyPassageFilter } from './applyPassageFilter'
import { DEFAULT_PASSAGE_FILTER as DEFAULT } from './DEFAULT_PASSAGE_FILTER'
import type { LoopAnalysis } from './LoopAnalysis'
import type { PassageSession } from './PassageSession'

const DAY = 86_400_000
const LOOP = {} as LoopAnalysis

/** A session on a day, by tempo: how many times through were measured, and how many weren't. */
function session(day: number, tempi: Record<number, readonly [number, number?]>): PassageSession {
  const at = day * DAY
  return {
    at,
    end: at,
    loops: Object.entries(tempi).flatMap(([tempo, [measured, short = 0]]) =>
      Array.from({ length: measured + short }, (_, i) => ({
        at,
        takeId: 'take',
        pass: i,
        startBar: 1,
        tempoPercent: Number(tempo),
        result: i < measured ? ('measured' as const) : ('below' as const),
        loop: i < measured ? LOOP : null,
      })),
    ),
  }
}

describe('what the page opens on', () => {
  it('the latest session with something to measure, at its most measured tempo, and 30 days', () => {
    const sessions = [
      session(1, { 60: [5] }),
      session(20, { 60: [3], 70: [6, 1], 80: [2, 9] }),
      session(21, { 70: [2, 4] }),
    ]
    expect(applyPassageFilter(sessions, DEFAULT)).toEqual({
      primary: 1,
      tempoPercent: 70,
      range: 'd30',
      compared: [0],
    })
  })
  it('of two tempos measured as often, the faster', () => {
    const sessions = [session(1, { 60: [4], 75: [4], 50: [3] })]
    expect(applyPassageFilter(sessions, DEFAULT).tempoPercent).toBe(75)
  })
  it('the last session where none has enough, with no tempo', () => {
    const sessions = [session(1, { 60: [2] }), session(2, { 60: [1], 70: [2] })]
    expect(applyPassageFilter(sessions, DEFAULT)).toMatchObject({ primary: 1, tempoPercent: null })
  })
})

describe('what was picked', () => {
  const sessions = [session(1, { 60: [5] }), session(5, { 60: [3], 70: [6], 80: [2] })]
  it('a session and a tempo it has enough of', () => {
    const at = (primaryAt: number, tempoPercent: number | null) =>
      applyPassageFilter(sessions, { ...DEFAULT, primaryAt, tempoPercent })
    expect(at(1 * DAY, null)).toMatchObject({ primary: 0, tempoPercent: 60, compared: [] })
    expect(at(5 * DAY, 60)).toMatchObject({ primary: 1, tempoPercent: 60 })
    // Too few, or never played there: the usual one instead, never one nearby.
    expect(at(5 * DAY, 80).tempoPercent).toBe(70)
    expect(at(5 * DAY, 65).tempoPercent).toBe(70)
  })
  it('a session with too little stays picked', () => {
    const few = [...sessions, session(6, { 60: [2] })]
    expect(applyPassageFilter(few, { ...DEFAULT, primaryAt: 6 * DAY })).toMatchObject({
      primary: 2,
      tempoPercent: null,
    })
  })
})

it('each time range counts back from the primary session, its edge included', () => {
  const sessions = [0, 9, 10, 69, 70, 92, 93, 100, 101].map((day) => session(day, { 60: [3] }))
  const compared = (range: (typeof DEFAULT)['range']) =>
    applyPassageFilter(sessions, { primaryAt: 100 * DAY, tempoPercent: null, range }).compared
  expect(compared('none')).toEqual([])
  expect(compared('d7')).toEqual([6])
  expect(compared('d30')).toEqual([4, 5, 6])
  expect(compared('d90')).toEqual([2, 3, 4, 5, 6])
  expect(compared('all')).toEqual([0, 1, 2, 3, 4, 5, 6])
})
