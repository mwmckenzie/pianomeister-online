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
import { holdsAt } from './holdsAt'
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
    expect(passage?.kept).toBe(11)
    expect(passage?.below).toBe(1)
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

  it('compares the last session with the one before, and with the steadiest at its tempo or faster', () => {
    const { passage } = report(
      SONG,
      [
        { id: 'a', startedAt: T0, tempoPercent: 70, player: wobble(10) },
        { id: 'b', startedAt: T0 + DAY, tempoPercent: 80, player: wobble(30) },
        { id: 'c', startedAt: T0 + 2 * DAY, tempoPercent: 80, player: wobble(60) },
        { id: 'd', startedAt: T0 + 3 * DAY, tempoPercent: 80, player: wobble(50) },
      ],
      { passage: 'song|1-2|right' },
    )
    // The steadiest, at 70%, is slower: it isn't the best.
    expect(passage?.compare).toEqual({ last: 3, before: 2, best: 1 })
    const spreads = passage?.sessions.map((s) => s.values.attackSpread ?? 0) ?? []
    expect(spreads[0]).toBeLessThan(spreads[1] as number)
    expect(spreads[1]).toBeLessThan(spreads[3] as number)
  })

  it('the best goes by the last session that counts, not by a newer one with too few loops', () => {
    const { passage } = report(
      SONG,
      [
        { id: 'a', startedAt: T0, tempoPercent: 70, player: wobble(10) },
        { id: 'b', startedAt: T0 + DAY, tempoPercent: 70, player: wobble(30) },
        { id: 'c', startedAt: T0 + 2 * DAY, tempoPercent: 90, times: 2, player: wobble(30) },
      ],
      { passage: 'song|1-2|right' },
    )
    expect(passage?.compare).toEqual({ last: 1, before: 0, best: 0 })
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
      { passage: 'song|1-2|right' },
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

  it('compares the last 30 days with the 30 before, else the last two sessions', () => {
    const early: Player = () => -40
    const twoSessions = report(
      SONG,
      [
        { id: 'a', startedAt: T0, player: early },
        { id: 'b', startedAt: T0 + DAY },
      ],
      { passage: 'song|1-2|right' },
    )
    expect(twoSessions.passage?.periods?.kind).toBe('session')
    expect(twoSessions.passage?.periods?.before.bars[0]?.attack?.middle).toBe(-40)
    expect(twoSessions.passage?.periods?.after.bars[0]?.attack?.middle).toBe(0)
    const months = report(
      SONG,
      [
        { id: 'a', startedAt: T0, player: early },
        { id: 'b', startedAt: T0 + 40 * DAY },
      ],
      { passage: 'song|1-2|right' },
    )
    expect(months.passage?.periods?.kind).toBe('month')
    expect(months.passage?.weeks).toBe(2)
    const one = report(SONG, [{ id: 'a', startedAt: T0 }], { passage: 'song|1-2|right' })
    expect(one.passage?.periods).toBeNull()
    expect(one.passage?.compare).toEqual({ last: 0, before: null, best: null })
  })

  it('draws the presses of the last loops through each bar, marking the last session', () => {
    const { passage } = report(
      SONG,
      [
        { id: 'a', startedAt: T0, times: 30 },
        { id: 'b', startedAt: T0 + DAY, times: 20 },
      ],
      { passage: 'song|1-2|right' },
    )
    const presses = passage?.presses
    // Eight notes a loop, of the last 40 loops.
    expect(presses?.note.length).toBe(REPORT.dotLoops * 8)
    expect(presses?.recent.filter((r) => r === 1).length).toBe(20 * 8)
    expect(passage?.notes.map((n) => n.x)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(passage?.bars).toEqual([
      { bar: 1, x: 0, beats: 4 },
      { bar: 2, x: 4, beats: 4 },
    ])
  })

  it('tells the loudness of each hand apart, but not where the hands are not known', () => {
    const practice = [
      { id: 'a', startedAt: T0, times: 4, practising: 'both' as const },
      { id: 'b', startedAt: T0 + DAY, times: 2, practising: 'both' as const },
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
    // A line per loop and hand; the last session's two loops stand out.
    expect(known?.loudness.loops.length).toBe(12)
    expect(known?.loudness.loops.filter((l) => l.recent).length).toBe(4)
    expect(known?.loudness.loops[0]?.bars).toEqual([
      { bar: 1, middle: 80 },
      { bar: 2, middle: 80 },
    ])
    expect(known?.sessions[0]?.values).toMatchObject({ loudnessRight: 0, loudnessLeft: 0 })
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
    expect(both.passage?.together.ms.every((ms) => ms === 0)).toBe(true)
  })
})
