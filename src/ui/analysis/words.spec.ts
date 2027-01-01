import { describe, expect, it } from 'vitest'

import type { Lens } from '@/core/analysis/Lens'
import type { MeasureValues } from '@/core/analysis/MeasureValues'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { figureCaptions } from './figureCaptions'
import { howToRead } from './howToRead'
import { jumpsText } from './jumpsText'
import { sessionsKey } from './sessionsKey'
import { lensFigures } from './lensFigures'
import { lensMeaning } from './lensMeaning'
import { lensMeasures } from './lensMeasures'
import { lensWords } from './lensWords'
import { loudnessRange } from './loudnessRange'
import { overTimeWords } from './overTimeWords'
import { sessionName } from './sessionName'

const T0 = new Date(2026, 11, 19, 12).getTime()
const DAY = 86_400_000
const NONE = { attackSpread: null } as MeasureValues
const spread = (attackSpread: number) => ({ ...NONE, attackSpread })
/** As much of a report as the words go by: two sessions, the second against the first. */
function report(fields: Record<string, unknown> = {}): PassageReport {
  return {
    sessions: [{ at: T0 }, { at: T0 + DAY }],
    filter: { primary: 1, tempoPercent: 75, range: 'd30', compared: [0] },
    primary: { loops: 12, values: spread(30), cause: null },
    before: { loops: 16, values: spread(51) },
    phrases: false,
    pedalMarks: true,
    loudness: { parts: ['right', 'left'] },
    holds: { limitMs: 50 },
    ...fields,
  } as unknown as PassageReport
}
const filter = (fields: object) => ({ filter: { ...report().filter, ...fields } })
const text = (r: PassageReport, lens: Lens, isWide = true) => howToRead(lens, r, isWide).join(' ')
const VIEWS = ['typical', 'each', 'every'] as const
const LENSES = [
  ...(['attack', 'release', 'tempo', 'pedal', 'loudness', 'together', 'chords'] as const),
]

describe('what each part of the page is of', () => {
  it('the figure, headers and middles of one session and tempo, the rest of the range', () => {
    expect(text(report(), 'attack')).toContain(
      'The left figure, the bar headers and the middle marks are 20 Dec 12:00 at 75%; earlier times through at the same tempo are faint. The sections below cover this session and the time range at every tempo.',
    )
    expect(text(report(), 'attack', false)).toContain('The upper figure,')
  })
  it('compared with nothing, nothing is faint', () => {
    const read = text(report(filter({ range: 'none', compared: [] })), 'attack')
    expect(read).toContain('at 75%. The sections below cover this session at every tempo.')
    expect(read).not.toContain('faint')
  })
  it('with nothing to measure, only what is below', () => {
    const read = text(report(filter({ tempoPercent: null })), 'attack')
    expect(read).toContain('The sections below cover this session and the time range,')
    expect(read).not.toContain('figure,')
  })
})

describe('the two captions', () => {
  const captions = (fields: Record<string, unknown> = {}, lens: Lens = 'attack') =>
    figureCaptions(lens, report(fields))
  it('name the session, the range, how many, and on Attack the difference', () => {
    expect(captions()).toEqual({
      primary: '20 Dec 12:00 at 75% · 12 measured times through',
      before:
        'Earlier at 75%, the 30 days before · 16 times through · 21 ms higher than this session',
    })
    expect(captions({}, 'tempo').before).toBe(
      'Earlier at 75%, the 30 days before · 16 times through',
    )
    const of = (ms: number) => captions({ before: { loops: 3, values: spread(ms) } }).before
    expect(of(20.4)).toMatch(/· 10 ms lower than this session$/)
    // As the two figures read, not as they were before rounding.
    expect(of(30.4)).toMatch(/· the same as this session$/)
  })
  it('say why there is no comparison', () => {
    const before = (loops: number, fields: object = {}) =>
      captions({ before: { loops, values: NONE }, ...filter(fields) }).before
    expect(before(0)).toBe('No earlier times through at 75% in the 30 days before')
    expect(before(0, { range: 'all' })).toBe('No earlier times through at 75%')
    expect(before(0, { range: 'none' })).toBe('Not compared: choose a time range below')
    expect(before(2)).toBe('Earlier at 75%, the 30 days before · 2 times through: a figure needs 3')
    expect(before(1)).toContain('· 1 time through: a figure needs 3')
  })
  it('say so where the session has nothing to measure', () => {
    expect(captions(filter({ tempoPercent: null })).primary).toBe(
      'Nothing to measure in 20 Dec 12:00',
    )
  })
})

it('a lens’s figure reads in words where it has a direction', () => {
  const of = (values: Partial<MeasureValues>, lens: Lens) =>
    lensFigures(lens, { ...NONE, ...values }, report())
  expect(of({ release: -57 }, 'release')).toEqual([{ value: '57 ms', name: 'early' }])
  expect(of({ release: 57 }, 'release')).toEqual([{ value: '57 ms', name: 'held over' }])
  expect(of({ release: 0 }, 'release')).toEqual([{ value: 'in time', name: '' }])
  expect(of({ attackSpread: 35 }, 'attack')).toEqual([{ value: '±35 ms', name: '' }])
  expect(of({ attackSpread: null }, 'attack')).toEqual([])
  expect(of({ loudnessRight: 4, loudnessLeft: 6 }, 'loudness').map((f) => f.name)).toEqual([
    'right hand',
    'left hand',
  ])
})

describe('everything the page says', () => {
  const KINDS = [
    ...(['line', 'best', 'holds', 'period', 'pernote', 'holdline', 'below', 'small'] as const),
  ]
  const drawn = {
    isBroken: true,
    primary: '20 Dec, 75%',
    before: '19 Dec, 75%',
    best: '19 Dec',
    sides: ['earlier at 75%', 'this session'],
    isInNotes: [true, true],
    isToday: true,
  } as const
  const all = (r: PassageReport) =>
    LENSES.flatMap((lens) => [
      lensMeaning(lens, r),
      text(r, lens),
      ...[
        ...VIEWS.map((view) => lensWords(lens, r, view)),
        ...KINDS.map((kind) => overTimeWords(kind, lens, r, drawn)),
      ].flatMap(({ what, key, note }) => [what, ...key.map((k) => k.text), note ?? '']),
    ])
  it('never calls anything better', () => {
    expect(all(report()).join('\n')).not.toMatch(/\b(better|worse|best is|is best)\b/i)
  })
  it('speaks of phrases without a loop, never of loops or times through', () => {
    expect(all(report({ phrases: true })).join('\n')).not.toMatch(/\bloops?\b|times? through/i)
  })
  it('speaks of no hands where they are not known', () => {
    const unknown = all(report({ loudness: { parts: [null] } })).filter((t) =>
      /(right|left|each) hand\b(?! first)/.test(t),
    )
    expect(unknown).toEqual([
      'Where both hands play at once: how long after the right hand the left one lands.',
      ...Array.from({ length: 2 }, () => unknown[0]),
    ])
  })
})

describe('the hands on Loudness', () => {
  it('are told apart where they are known, and one otherwise', () => {
    expect(lensMeasures('loudness', report()).map((m) => [m.key, m.name])).toEqual([
      ['loudnessRight', 'right hand'],
      ['loudnessLeft', 'left hand'],
    ])
    const loudness = { parts: [null] }
    const unknown = report({ loudness })
    expect(lensMeasures('loudness', unknown).map((m) => [m.key, m.name])).toEqual([
      ['loudnessSpread', 'both hands together'],
    ])
    expect(text(unknown, 'loudness')).not.toMatch(/melody|R and L/)
  })
})

it('a key has every mark its tab can draw, the middles in the hands’ colours', () => {
  const key = (r: PassageReport) =>
    lensWords('attack', r, 'typical').key.map((k) => [k.text, k.shapes[0]?.colour])
  expect(key(report())).toEqual([
    ['early', '#6393ea'],
    ['late', '#d0853f'],
    ['faint: earlier at this tempo', '#6393ea'],
    ['right hand', '#38a892'],
    ['left hand: a note’s middle press', '#a07be8'],
    ['a note with fewer than 3 matched presses', '#59637a'],
    ['too far off for this scale', '#a7b0c6'],
  ])
  expect(key(report({ loudness: { parts: [null] } }))[3]).toEqual(['a note’s middle press', '#fff'])
  expect(key(report({ loudness: { parts: ['left'] } }))[3]).toEqual([
    'left hand: a note’s middle press',
    '#a07be8',
  ])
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

it('names a session by its day, and by its time where two share one', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime()
  const sessions = [{ at: at(19, 12) }, { at: at(20, 9) }, { at: at(20, 18) }]
  expect(sessionName(at(19, 12), sessions)).toBe('19 Dec')
  expect(sessionName(at(20, 9), sessions)).toContain('09:00')
})
