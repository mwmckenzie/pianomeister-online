import { describe, expect, it } from 'vitest'

import type { PassageReport } from '@/core/analysis/PassageReport'

import { howToRead } from './howToRead'
import { jumpsText } from './jumpsText'
import { sessionsKey } from './sessionsKey'
import { lensMeasures } from './lensMeasures'
import { lensWords } from './lensWords'
import { loudnessRange } from './loudnessRange'

const DAY = 86_400_000
const T0 = Date.UTC(2026, 11, 19, 12)
/** As much of a report as the words go by: four loops one day, two the next. */
function report(fields: Record<string, unknown> = {}): PassageReport {
  return {
    sessions: [
      { at: T0, kept: 4 },
      { at: T0 + DAY, kept: 2 },
    ],
    compare: { last: 0, before: null, best: null },
    kept: 6,
    phrases: false,
    pedalMarks: true,
    presses: { recent: [0, 1] },
    loudness: { parts: ['right', 'left'], typical: [], loops: [] },
    ...fields,
  } as unknown as PassageReport
}
const text = (r: PassageReport, ...[lens, view]: ['loudness' | 'attack', 'typical' | 'every']) =>
  howToRead(lens, r, view, true).join(' ')

describe('which loops each part is of', () => {
  it('the headline of one session, the rest of all', () => {
    expect(text(report(), 'loudness', 'typical')).toContain(
      'The headline is 19 Dec only; the chart and the bar headers cover all 6 loops.',
    )
    expect(lensWords('loudness', report(), 'typical', false, false).what).toContain(
      'in all 6 loops',
    )
  })
  it('all the same, with one session', () => {
    const one = report({ sessions: [{ at: T0, kept: 4 }], kept: 4 })
    expect(text(one, 'attack', 'typical')).toContain(
      'The headline, the chart and the bar headers cover all 4 loops.',
    )
  })
  it('the chart only of the last forty, where there are more; but Typical of all', () => {
    const many = report({ kept: 60 })
    expect(text(many, 'attack', 'typical')).toContain('the chart the last 40 through each bar')
    expect(text(many, 'loudness', 'typical')).not.toContain('the last 40')
  })
  it('phrases, practising without a loop', () => {
    const read = text(report({ phrases: true }), 'attack', 'typical')
    expect(read).toContain('all 6 phrases')
    expect(read).not.toMatch(/\bloops?\b/)
  })
})

describe('the hands on Loudness', () => {
  it('are told apart where they are known, and one otherwise', () => {
    expect(lensMeasures('loudness', report()).map((m) => [m.key, m.name])).toEqual([
      ['loudnessRight', 'right hand'],
      ['loudnessLeft', 'left hand'],
    ])
    const loudness = { parts: [null], typical: [], loops: [] }
    const unknown = report({ loudness })
    expect(lensMeasures('loudness', unknown).map((m) => [m.key, m.name])).toEqual([
      ['loudnessSpread', 'both hands together'],
    ])
    expect(text(unknown, 'loudness', 'typical')).not.toMatch(/melody|R and L/)
  })
})

it('a key has only the marks that are drawn', () => {
  const key = (r: PassageReport, off: boolean) =>
    lensWords('attack', r, 'typical', off, off).key.map((k) => k.text)
  expect(key(report(), true)).toEqual([
    'early',
    'late',
    'faint: before 20 Dec',
    'that note’s middle press',
    'too far off for this scale',
    'a note with fewer than 3 matched presses',
  ])
  expect(key(report({ presses: { recent: [1] } }), false)).toHaveLength(3)
})

describe('the loudness scale', () => {
  const usual = Array.from({ length: 200 }, (_, i) => 72 + (i % 30))
  it('of single presses fits most, not a few very soft ones', () => {
    expect(loudnessRange([...usual, 12, 20, 26], true).lo).toBe(70)
    expect(loudnessRange([...usual, 12, 20, 26]).lo).toBe(10)
  })
  it('is never too narrow, with round ends', () => {
    const { lo, hi, ticks } = loudnessRange([127, 127], true)
    expect(hi - lo).toBeGreaterThanOrEqual(30)
    expect(ticks[0]).toBe(lo)
    expect(ticks[ticks.length - 1]).toBe(hi)
  })
})

describe('the sessions’ squares', () => {
  const measured = {
    at: T0,
    tempoPercent: 80,
    result: 'measured',
    spread: 40,
    tempo: null,
  } as const
  const short = { at: T0, tempoPercent: 80, result: 'below' } as const
  const texts = (...args: Parameters<typeof sessionsKey>) => sessionsKey(...args).map((k) => k.text)
  it('have a key of the kinds drawn', () => {
    expect(texts([measured, short], false)).toEqual([
      'one loop: the brighter, the smaller its attack spread',
      'not measured',
    ])
    expect(texts([measured], true)).toEqual([
      'one phrase: the brighter, the smaller its attack spread',
    ])
  })
})

it('names the pauses and jumps a spread comes from', () => {
  const text = (...at: (readonly [number, number])[]) =>
    jumpsText({ kind: 'jumps', at: at.map(([bar, ms]) => ({ bar, ms, loops: 1 })) })
  expect(text([94, 900])).toBe('Mostly a pause at bar 94.')
  expect(text([94, -900])).toBe('Mostly a jump ahead at bar 94.')
  expect(text([12, 900], [30, 700])).toBe('Mostly pauses at bars 12 and 30.')
  expect(text([12, -900], [30, -700], [31, -600])).toBe('Mostly jumps ahead at bars 12, 30 and 31.')
  expect(text([12, -900], [30, 700])).toBe('Mostly pauses and jumps ahead at bars 12 and 30.')
  expect(text([1, 600], [2, 900], [3, 600], [4, 600])).toBe('Mostly pauses, the longest at bar 2.')
})
