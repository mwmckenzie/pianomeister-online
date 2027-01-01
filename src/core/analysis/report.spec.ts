// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { packTakeInput } from '../play/packTakeInput'
import type { PractisedHands } from '../play/PractisedHands'
import type { Take } from '../play/Take'
import type { TakeNote } from '../play/TakeInput'
import { takeUnits } from '../play/takeUnits'
import type { Song } from '../song/Song'
import { makeTake } from '../testing/makeTake'
import type { LoopRange } from '../transport/LoopRange'
import { analyseTake } from './analyseTake'
import { DEFAULT_ANALYSIS_RULES as RULES } from './AnalysisRules'
import type { AnalysisNote } from './AnalysisSong'
import { buildAnalysisSong } from './buildAnalysisSong'
import { DEFAULT_PASSAGE_FILTER } from './DEFAULT_PASSAGE_FILTER'
import { holdsAt } from './holdsAt'
import type { PassageFilter } from './PassageFilter'
import { REPORT } from './REPORT'
import type { ReportInput } from './ReportInput'
import { reportSong } from './reportSong'
import type { TakeAnalysis } from './TakeAnalysis'

const PPQ = 480
const OPTIONS = { windowBeats: 0.25, keepFrom: 50 }
const MINUTE = 60_000
const DAY = 86_400_000
const T0 = Date.UTC(2026, 11, 1, 18)

/** 4/4 at 120, eight bars, a note a beat in each hand; the left hand an octave down. */
function songOf(chords = false) {
  const written: [number, number, 'R' | 'L'][] = []
  for (let beat = 0; beat < 32; beat++) {
    written.push([beat, 72 + (beat % 8), 'R'], [beat, 48 + (beat % 8), 'L'])
    if (chords && beat % 4 === 0) written.push([beat, 52 + (beat % 8), 'L'])
  }
  written.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const notes = written.map(([beat, midi], i) => ({
    id: String(i),
    track: 0,
    channel: 0,
    midi,
    startTick: beat * PPQ,
    endTick: Math.round((beat + 0.9) * PPQ),
    velocity: 80,
  }))
  const song: Song = {
    id: 'song',
    title: '',
    format: 1,
    trackCount: 1,
    ppq: PPQ,
    notes,
    noteIds: notes.map((n) => n.id),
    channels: [],
    tempoEvents: [],
    timeSignatureEvents: [],
    pedalIntervals: [],
    durationTicks: 32 * PPQ,
    durationSeconds: 16,
  }
  return buildAnalysisSong(song, written.map((n) => n[2]).join(''), null)
}
type TestSong = ReturnType<typeof songOf>

/** How late a note is played in a time through, ms; null leaves it out. */
type Player = (note: AnalysisNote, pass: number) => number | null

interface Practice {
  readonly id: string
  readonly startedAt: number
  readonly times?: number
  readonly tempoPercent?: number
  readonly practising?: PractisedHands
  readonly bars?: LoopRange
  readonly player?: Player
}

/** A take of a loop played `times`, judged and analysed as the app does. */
function practise(song: TestSong, p: Practice): { take: Take; analysis: TakeAnalysis } {
  const { times = 4, tempoPercent = 100, practising = 'right' } = p
  const bars = p.bars ?? { startBar: 1, endBar: 2 }
  const player = p.player ?? (() => 0)
  const perSec = 100_000 / tempoPercent
  const [unit] = takeUnits(bars, song.barMap, song.tempoMap)
  if (unit === undefined) throw new Error('no bars')
  const length = (unit.endSec - unit.startSec) * perSec
  const startMs = (pass: number) => 500 + pass * length
  const notes: TakeNote[] = []
  for (let pass = 0; pass < times; pass++) {
    for (const note of song.notes) {
      if (note.startSec < unit.startSec || note.startSec >= unit.endSec) continue
      const late = player(note, pass)
      if (late === null) continue
      const on = startMs(pass) + (note.startSec - unit.startSec) * perSec + late
      const off = on + (note.endSec - note.startSec) * perSec
      notes.push({
        midi: note.midi,
        velocity: 80,
        on: Math.round(on * 10),
        off: Math.round(off * 10),
      })
    }
  }
  const raw = makeTake({
    id: p.id,
    startedAt: p.startedAt,
    practising,
    tempoPercent,
    loop: bars,
    inputOffsetMs: 0,
    anchors: Array.from({ length: times }, (_, pass) => ({
      at: Math.round(startMs(pass) * 10),
      songSec: unit.startSec,
      rate: tempoPercent / 100,
      reason: pass === 0 ? ('start' as const) : ('wrap' as const),
      countInEnd: null,
    })),
    end: Math.round(startMs(times) * 10),
    input: packTakeInput({ notes: notes.sort((a, b) => a.on - b.on), pedals: [] }),
  })
  return { take: raw, analysis: analyseTake(raw, song, OPTIONS) }
}

function report(
  song: TestSong,
  practice: readonly Practice[],
  extra: Partial<ReportInput> = {},
): ReturnType<typeof reportSong> {
  const done = practice.map((p) => practise(song, p))
  return reportSong({
    song,
    takes: done.map((d) => d.take),
    analyses: done.map((d) => d.analysis),
    handsKnown: true,
    rules: RULES,
    gapMs: 30 * MINUTE,
    holdLimitMs: 50,
    passage: null,
    ...extra,
  })
}

/** When a session starting with a take counts from: its first time through. */
const startOf = (startedAt: number) => startedAt + 500

/** Each note off by up to ±`ms`, the same way every time. */
const wobble =
  (ms: number): Player =>
  (note, pass) =>
    ((((note.midi * 7 + pass * 13) % 9) - 4) / 4) * ms

describe('a song report', () => {
  const SONG = songOf()

  it('lists the passages by bars and hands, the most recently practised first', () => {
    const { passages } = report(SONG, [
      { id: 'a', startedAt: T0 },
      { id: 'b', startedAt: T0 + DAY, practising: 'both' },
      { id: 'c', startedAt: T0 + 2 * DAY, bars: { startBar: 3, endBar: 4 }, tempoPercent: 80 },
      { id: 'd', startedAt: T0 + 3 * DAY },
    ])
    expect(passages.map((p) => p.key)).toEqual([
      'song|1-2|right',
      'song|3-4|right',
      'song|1-2|both',
    ])
    expect(passages[0]).toMatchObject({ kept: 8, loops: 8, tempoPercent: 100, phrases: false })
    expect(passages[1]).toMatchObject({ tempoPercent: 80, kept: 4 })
  })

  it('a session is the practice within the gap; its cells say which loops were measured', () => {
    const below: Player = (note, pass) => (pass === 1 && note.beat > 1.5 ? null : 0)
    const { passage } = report(
      SONG,
      [
        { id: 'a', startedAt: T0, player: below },
        { id: 'b', startedAt: T0 + 10 * MINUTE },
        { id: 'c', startedAt: T0 + 2 * DAY },
      ],
      { passage: 'song|1-2|right' },
    )
    expect(passage?.sessions.map((s) => [s.kept, s.below])).toEqual([
      [7, 1],
      [4, 0],
    ])
    expect(passage?.sessions[0]?.cells.map((c) => c.result)).toEqual([
      'measured',
      'below',
      ...Array.from({ length: 6 }, () => 'measured'),
    ])
  })

  it('a take with nothing to show still starts a session, for the one after it', () => {
    const { passage } = report(
      SONG,
      [
        { id: 'a', startedAt: T0 },
        // Two hours later, nothing played, then at once a take that is.
        { id: 'b', startedAt: T0 + 120 * MINUTE, player: () => null },
        { id: 'c', startedAt: T0 + 121 * MINUTE },
      ],
      { passage: 'song|1-2|right' },
    )
    expect(passage?.sessions.map((s) => s.kept)).toEqual([4, 4])
  })

  it('compares the primary session at its tempo only, with all the practice before it', () => {
    const practice = [
      { id: 'a', startedAt: T0, tempoPercent: 80, player: wobble(30) },
      { id: 'b', startedAt: T0 + 50 * DAY, tempoPercent: 80, player: wobble(60) },
      // Steadier, but slower and faster: neither counts at 80%.
      { id: 'c', startedAt: T0 + 51 * DAY, tempoPercent: 70, player: wobble(10) },
      { id: 'd', startedAt: T0 + 52 * DAY, tempoPercent: 90, player: wobble(10) },
      // At 80%, but too few.
      { id: 'e', startedAt: T0 + 53 * DAY, tempoPercent: 80, times: 2, player: wobble(5) },
      { id: 'f', startedAt: T0 + 54 * DAY, tempoPercent: 80, player: wobble(50) },
      { id: 'g', startedAt: T0 + 55 * DAY, tempoPercent: 80, player: wobble(5) },
    ]
    const [first, second, , , , sixth] = practice.map((p) => startOf(p.startedAt))
    // Whatever it's compared with, and never a later session.
    for (const range of ['none', 'd7', 'all'] as const) {
      const { passage } = report(SONG, practice, {
        passage: 'song|1-2|right',
        filter: { primaryAt: sixth ?? 0, tempoPercent: null, range },
      })
      const { primary, before, best } = passage?.compare ?? {}
      expect([primary?.at, before?.at, best?.at]).toEqual([sixth, second, first])
    }
  })

  it('the tempo it holds at: the fastest whose middle loop is within the limit, from three loops', () => {
    const { passage } = report(
      SONG,
      [
        { id: 'a', startedAt: T0, tempoPercent: 60, player: wobble(20) },
        { id: 'b', startedAt: T0 + DAY, tempoPercent: 70, player: wobble(40) },
        { id: 'c', startedAt: T0 + 2 * DAY, tempoPercent: 80, player: wobble(150) },
        { id: 'd', startedAt: T0 + 3 * DAY, tempoPercent: 90, player: wobble(20), times: 2 },
      ],
      {
        passage: 'song|1-2|right',
        filter: { ...DEFAULT_PASSAGE_FILTER, primaryAt: startOf(T0 + 3 * DAY) },
      },
    )
    expect(passage?.holds.tempi.map((t) => [t.tempoPercent, t.within])).toEqual([
      [60, true],
      [70, true],
      [80, false],
      // Steady, but only two loops.
      [90, false],
    ])
    expect(passage?.holds.at).toBe(70)
    expect(holdsAt([{ tempoPercent: 50, spread: 51 }], 50).at).toBeNull()
  })

  it('the primary session and the comparison are told apart, at the same tempo only', () => {
    const late =
      (ms: number): Player =>
      () =>
        ms
    const practice = [
      { id: 'a', startedAt: T0, player: late(-40), times: 3 },
      { id: 'b', startedAt: T0 + 20 * DAY, player: late(-20), times: 7 },
      { id: 'c', startedAt: T0 + 20 * DAY + MINUTE, player: late(30), times: 3, tempoPercent: 80 },
      { id: 'd', startedAt: T0 + 40 * DAY, player: late(10), times: 5 },
    ]
    const passageOf = (filter: Partial<PassageFilter> = {}) =>
      report(SONG, practice, {
        passage: 'song|1-2|right',
        filter: { ...DEFAULT_PASSAGE_FILTER, ...filter },
      }).passage
    const month = passageOf()
    expect([month?.primary.loops, month?.before.loops]).toEqual([5, 7])
    expect([month?.primary.values.attack, month?.before.values.attack]).toEqual([10, -20])
    // Of the primary session only, as its figure: headers, notes, middles.
    expect(month?.barFigures.every((b) => b.attack?.middle === 10)).toBe(true)
    expect(month?.noteFigures.every((n) => n.attack?.middle === 10)).toBe(true)
    expect(month?.periods?.before.bars[0]?.attack?.middle).toBe(-20)
    expect(month?.periods?.after.bars[0]?.attack?.middle).toBe(10)
    expect(month?.tempo.loops.map((l) => l.primary)).toEqual([
      ...Array.from({ length: 7 }, () => false),
      ...Array.from({ length: 5 }, () => true),
    ])
    expect(month?.pedal.map((p) => p.primary)).toEqual([
      ...Array.from({ length: 5 }, () => true),
      ...Array.from({ length: 7 }, () => false),
    ])
    // Below the chart, every tempo of the same sessions.
    expect(month?.loops.map((l) => l.tempoPercent)).toEqual([
      ...Array.from({ length: 7 }, () => 100),
      ...Array.from({ length: 3 }, () => 80),
      ...Array.from({ length: 5 }, () => 100),
    ])
    expect(month?.holds.tempi.map((t) => [t.tempoPercent, t.spreads.length])).toEqual([
      [80, 3],
      [100, 12],
    ])
    expect(month?.overSessions).toHaveLength(2)

    const everything = passageOf({ range: 'all' })
    expect(everything?.before.loops).toBe(10)
    expect(everything?.overSessions).toHaveLength(3)

    const nothing = passageOf({ range: 'none' })
    expect(nothing?.before.loops).toBe(0)
    expect(nothing?.periods).toBeNull()
    expect(nothing?.loops).toHaveLength(5)
    expect(nothing?.overSessions).toHaveLength(1)
    expect(nothing?.presses.primary.includes(0)).toBe(false)
  })

  it('a comparison with one or two times through is drawn, but has no figure', () => {
    const { passage } = report(
      SONG,
      [
        { id: 'a', startedAt: T0, times: 2 },
        { id: 'b', startedAt: T0 + DAY },
      ],
      { passage: 'song|1-2|right' },
    )
    expect(passage?.before.loops).toBe(2)
    // Nor any other figure.
    expect(Object.values(passage?.before.values ?? { none: 0 }).every((v) => v === null)).toBe(true)
    expect(passage?.presses.primary.filter((p) => p === 0)).toHaveLength(2 * 8)
    expect(passage?.periods).toBeNull()
  })

  it('a session with too little to measure keeps its notes and bars, and nothing else', () => {
    const { passage } = report(SONG, [{ id: 'a', startedAt: T0, times: 2 }], {
      passage: 'song|1-2|right',
    })
    expect(passage?.filter.tempoPercent).toBeNull()
    expect(passage?.notes).toHaveLength(8)
    expect(passage?.presses.note).toEqual([])
    expect(passage?.primary.loops).toBe(0)
    expect(passage?.compare).toEqual({ primary: null, before: null, best: null })
    // The same tabs and hands as any other session of the passage, so nothing moves.
    expect(passage?.loudness.parts).toEqual(['right'])
    expect(passage?.loops).toHaveLength(2)
  })

  it('draws the primary session in full, and of the comparison the newest loops', () => {
    const { passage } = report(
      SONG,
      [
        { id: 'a', startedAt: T0, times: 60, player: (_, pass) => (pass < 20 ? -50 : 0) },
        { id: 'b', startedAt: T0 + DAY, times: 50 },
      ],
      { passage: 'song|1-2|right' },
    )
    const presses = passage?.presses
    // Eight notes a loop. The primary's come last, to be on top.
    expect(presses?.note.length).toBe((REPORT.dotLoops + 50) * 8)
    expect(presses?.primary.slice(0, REPORT.dotLoops * 8).every((p) => p === 0)).toBe(true)
    expect(presses?.primary.slice(REPORT.dotLoops * 8).every((p) => p === 1)).toBe(true)
    // The oldest twenty are left out of the drawing, and said to be; not of the figure.
    expect(presses?.attack.includes(-50)).toBe(false)
    expect(passage?.notDrawn).toBe(20)
    expect(passage?.before.loops).toBe(60)
    expect(passage?.tempo.loops).toHaveLength(REPORT.dotLoops + 50)
    expect(passage?.notes.map((n) => n.x)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(passage?.bars).toEqual([
      { bar: 1, x: 0, beats: 4 },
      { bar: 2, x: 4, beats: 4 },
    ])
  })

  it('holds over time reaches as far back as the time range', () => {
    const practice = [0, 7, 14, 84].map((day) => ({ id: `d${day}`, startedAt: T0 + day * DAY }))
    const weeks = (range: PassageFilter['range']) => {
      const { passage } = report(SONG, practice, {
        passage: 'song|1-2|right',
        filter: { ...DEFAULT_PASSAGE_FILTER, range },
      })
      return [passage?.weeks, passage?.holdsOverTime.length]
    }
    expect(weeks('d30')).toEqual([1, 1])
    // Held in the weeks up to each of the first three, and two more after them; then the last.
    expect(weeks('all')[0]).toBe(4)
    expect(weeks('all')[1]).toBeGreaterThan(4)
  })

  it('tells the loudness of each hand apart, but not where the hands are not known', () => {
    const practice = [
      { id: 'a', startedAt: T0, times: 4, practising: 'both' as const },
      { id: 'b', startedAt: T0 + DAY, times: 3, practising: 'both' as const },
    ]
    const passage = 'song|1-2|both'
    const known = report(SONG, practice, { passage }).passage
    expect(known?.loudness.parts).toEqual(['right', 'left'])
    expect(known?.loudness.typical.map((t) => [t.part, t.bar])).toEqual([
      ['right', 1],
      ['right', 2],
      ['left', 1],
      ['left', 2],
    ])
    // The comparison's middle beside it, without the middle half around it.
    expect(known?.loudness.before).toHaveLength(4)
    expect(known?.loudness.before[0]).toEqual({ part: 'right', bar: 1, middle: 80 })
    // A line per loop and hand; the primary session's three loops stand out.
    expect(known?.loudness.loops.length).toBe(14)
    expect(known?.loudness.loops.filter((l) => l.primary).length).toBe(6)
    expect(known?.loudness.loops[0]?.bars).toEqual([
      { bar: 1, middle: 80 },
      { bar: 2, middle: 80 },
    ])
    expect(known?.primary.values).toMatchObject({ loudnessRight: 0, loudnessLeft: 0 })
    const unknown = report(SONG, practice, { passage, handsKnown: false }).passage
    expect(unknown?.loudness.parts).toEqual([null])
    expect(unknown?.loudness.typical.length).toBe(2)
    const right = report(SONG, [{ id: 'a', startedAt: T0 }], { passage: 'song|1-2|right' }).passage
    expect(right?.loudness.parts).toEqual(['right'])
    expect(right?.loudness.typical.length).toBe(2)
  })

  it('offers hands together practising both, and chords where they were played', () => {
    const right = report(SONG, [{ id: 'a', startedAt: T0 }], { passage: 'song|1-2|right' })
    expect(right.passage?.lenses).toEqual(['attack', 'release', 'tempo', 'pedal', 'loudness'])
    const chords = songOf(true)
    const both = report(chords, [{ id: 'a', startedAt: T0, practising: 'both' }], {
      passage: 'song|1-2|both',
    })
    expect(both.passage?.lenses).toEqual([
      'attack',
      'release',
      'tempo',
      'pedal',
      'loudness',
      'together',
      'chords',
    ])
    expect(both.passage?.chord?.midi).toEqual([48, 52])
    expect(both.passage?.chord?.rows).toHaveLength(4)
    expect(both.passage?.together.ms.every((ms) => ms === 0)).toBe(true)
  })

  it('offers chords practising one hand too, where that hand has them', () => {
    const song = songOf(true)
    const only = (practising: 'left' | 'right') =>
      report(song, [{ id: 'a', startedAt: T0, practising }], { passage: `song|1-2|${practising}` })
        .passage
    expect(only('left')?.lenses).toContain('chords')
    expect(only('left')?.chord?.midi).toEqual([48, 52])
    expect(only('right')?.lenses).not.toContain('chords')
    expect(only('right')?.chord).toBeNull()
  })
})
