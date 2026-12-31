// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { packTakeInput } from '../play/packTakeInput'
import type { PractisedHands } from '../play/PractisedHands'
import type { Take } from '../play/Take'
import type { TakeNote, TakePedal } from '../play/TakeInput'
import { takeUnits } from '../play/takeUnits'
import type { Song } from '../song/Song'
import { makeTake } from '../testing/makeTake'
import { analyseTake } from './analyseTake'
import { DEFAULT_ANALYSIS_RULES as RULES } from './AnalysisRules'
import type { AnalysisNote } from './AnalysisSong'
import { buildAnalysisSong } from './buildAnalysisSong'
import type { LoopAnalysis } from './LoopAnalysis'
import type { TakeAnalysis } from './TakeAnalysis'
import { localTempos } from './localTempos'
import { measureBars } from './measureBars'
import { measureGroup } from './measureGroup'
import { measureLoop } from './measureLoop'
import { measureNotes } from './measureNotes'

const PPQ = 480
const OPTIONS = { windowBeats: 0.25, keepFrom: 50 }

type Written = [beat: number, midi: number, hand: 'R' | 'L', length?: number, velocity?: number]

/** 4/4 at 120: a beat is half a second. Beats from 0; lengths in beats. */
function songOf(written: readonly Written[], fields: Partial<Song> = {}) {
  const sorted = [...written].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const notes = sorted.map(([beat, midi, , length = 0.9, velocity = 80], i) => ({
    id: String(i),
    track: 0,
    channel: 0,
    midi,
    startTick: Math.round(beat * PPQ),
    endTick: Math.round((beat + length) * PPQ),
    velocity,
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
    durationTicks: 4 * 4 * PPQ,
    durationSeconds: 8,
    ...fields,
  }
  return buildAnalysisSong(song, sorted.map((n) => n[2]).join(''), null)
}
type TestSong = ReturnType<typeof songOf>

/** How one written note is played, times through from 0; null leaves it out. */
interface Played {
  readonly late?: number
  /** ms after its written end. */
  readonly release?: number
  readonly velocity?: number
}
type Player = (note: AnalysisNote, pass: number) => Played | null

/** Bars 1 to 4 looped `times`, judged and analysed as the app does. */
function analyse(
  song: TestSong,
  player: Player,
  {
    times = 1,
    tempoPercent = 100,
    practising = 'right' as PractisedHands,
    pedals = [] as readonly TakePedal[],
    extra = [] as readonly { midi: number; ms: number }[],
    bars = { startBar: 1, endBar: 4 },
    inputOffsetMs = 0,
  } = {},
): TakeAnalysis & { readonly take: Take } {
  const perSec = 100_000 / tempoPercent
  const [unit] = takeUnits(bars, song.barMap, song.tempoMap)
  if (unit === undefined) throw new Error('no bars')
  const length = (unit.endSec - unit.startSec) * perSec
  const startMs = (pass: number) => 500 + pass * length
  const notes: TakeNote[] = []
  const press = (midi: number, on: number, off: number, velocity: number) =>
    notes.push({
      midi,
      velocity,
      on: Math.round((on + inputOffsetMs) * 10),
      off: Math.round((off + inputOffsetMs) * 10),
    })
  for (let pass = 0; pass < times; pass++) {
    for (const note of song.notes) {
      if (note.startSec < unit.startSec || note.startSec >= unit.endSec) continue
      const played = player(note, pass)
      if (played === null) continue
      const at = (sec: number) => startMs(pass) + (sec - unit.startSec) * perSec
      const on = at(note.startSec) + (played.late ?? 0)
      const off = Math.max(on + 1, at(note.endSec) + (played.release ?? 0))
      press(note.midi, on, off, played.velocity ?? 80)
    }
  }
  for (const { midi, ms } of extra) press(midi, 500 + ms, 600 + ms, 80)
  const raw: Take = makeTake({
    id: 't',
    startedAt: 1_000_000,
    practising,
    tempoPercent,
    loop: bars,
    inputOffsetMs,
    anchors: Array.from({ length: times }, (_, pass) => ({
      at: Math.round(startMs(pass) * 10),
      songSec: unit.startSec,
      rate: tempoPercent / 100,
      reason: pass === 0 ? ('start' as const) : ('wrap' as const),
      countInEnd: null,
    })),
    end: Math.round(startMs(times) * 10),
    input: packTakeInput({ notes: notes.sort((a, b) => a.on - b.on), pedals }),
  })
  return { take: raw, ...analyseTake(raw, song, OPTIONS) }
}

const figures = (song: TestSong, loops: readonly LoopAnalysis[]) =>
  loops.map((loop) => measureLoop(loop, song, RULES))
/** The only loop's figures. */
function only(song: TestSong, loops: readonly LoopAnalysis[]) {
  const [first] = figures(song, loops)
  if (first === undefined || loops.length !== 1) throw new Error(`${loops.length} loops`)
  return first
}

/** A scale over four bars, a note a beat, the right hand. */
const SCALE = songOf(Array.from({ length: 16 }, (_, i): Written => [i, 60 + i, 'R']))

describe('attack and tempo', () => {
  it('a steady but late player is late, and steady', () => {
    const { loops } = analyse(SCALE, () => ({ late: 60 }))
    const { attack, tempo } = only(SCALE, loops)
    expect(attack).toEqual({ middle: 60, spread: 0, count: 16 })
    expect(tempo).toMatchObject({
      average: 100,
      variation: 0,
      startMs: 60,
      endMs: 60,
      drift: 0,
      caughtUp: false,
    })
  })

  it('is against the song at the tempo set, with the input offset taken off', () => {
    const { loops } = analyse(SCALE, () => ({ late: 30 }), { tempoPercent: 50, inputOffsetMs: 80 })
    expect(only(SCALE, loops).attack?.middle).toBe(30)
    expect(loops[0]?.tempoPercent).toBe(50)
  })

  it('a gradual slowdown falls behind, and what comes after it is late', () => {
    // Steady for two bars, then each beat a little longer than the last.
    const behind = (beat: number) => (beat <= 8 ? 0 : 1.8 * (beat - 8) ** 2)
    const { loops } = analyse(SCALE, (n) => ({ late: behind(n.startSec * 2) }))
    const { tempo } = only(SCALE, loops)
    expect(tempo?.average).toBeLessThan(99.5)
    expect(tempo?.drift).toBeLessThan(-0.5)
    const bars = measureBars([...loops, ...loops, ...loops], SCALE, BARS, 'right', RULES)
    expect(bars.map((b) => Math.round(b.attack?.middle ?? NaN))).toEqual([0, 0, 5, 55])
  })

  it('playing 4% faster throughout pulls ahead by 4%', () => {
    const { loops } = analyse(SCALE, (n) => ({ late: -n.startSec * 1000 * (1 - 1 / 1.04) + 60 }))
    const { tempo } = only(SCALE, loops)
    expect(tempo?.average).toBeCloseTo(104, 1)
    expect(tempo?.variation).toBeCloseTo(0, 1)
    expect(tempo?.drift).toBeCloseTo(4, 1)
  })

  it('one late note is one slow beat and one fast one', () => {
    const { loops } = analyse(SCALE, (n) => ({ late: n.startSec === 2 ? 50 : 0 }))
    const uneven = localTempos(loops[0] as LoopAnalysis, SCALE).filter((t) => t.percent !== 100)
    // Beats are 500 ms: one took 550, the next 450.
    expect(uneven.map((t) => [t.fromSec, t.toSec, Math.round(t.percent)])).toEqual([
      [1.5, 2, 91],
      [2, 2.5, 111],
    ])
  })

  it('a few quick notes at one end hardly move the tempo', () => {
    const quick = [12, 12.1, 12.2, 12.3].map((beat, i): Written => [beat, 80 + i, 'R', 0.05])
    const song = songOf([
      ...Array.from({ length: 6 }, (_, i): Written => [i, 60 + i, 'R']),
      ...quick,
    ])
    const { loops } = analyse(song, (n) => ({ late: n.midi === 83 ? 60 : 0 }))
    expect(only(song, loops).tempo?.drift).toBeCloseTo(-0.3, 1)
    expect(only(song, loops).tempo?.average).toBeCloseTo(99.7, 0)
  })

  it('follows the tempo changes the song writes', () => {
    // Half as fast from bar 3.
    const song = songOf(
      Array.from({ length: 16 }, (_, i): Written => [i, 60 + i, 'R']),
      {
        tempoEvents: [
          { tick: 0, microsPerQuarter: 500_000 },
          { tick: 8 * PPQ, microsPerQuarter: 1_000_000 },
        ],
      },
    )
    const { loops } = analyse(song, () => ({}))
    expect(only(song, loops)).toMatchObject({
      attack: { middle: 0, spread: 0 },
      tempo: { average: 100, variation: 0, drift: 0 },
    })
  })
})

const BARS = { startBar: 1, endBar: 4 }

describe('release', () => {
  it('in time, early, and held over, with how much', () => {
    // Band: an eighth of a beat, 62.5 ms; a quarter of the note is more.
    const release = (beat: number) => [0, 60, -60, 100, -100, 300][beat % 6] ?? 0
    const { loops } = analyse(SCALE, (n) => ({ release: release(n.startSec * 2) }))
    expect(loops[0]?.release.slice(0, 6)).toEqual([0, 60, -60, 100, -100, 300])
    expect(only(SCALE, loops).releases).toEqual({
      inTime: 9,
      early: 2,
      earlyPedalled: 0,
      heldOver: 5,
    })
  })

  it('early with the pedal down is counted as the pedal holding it', () => {
    const { loops } = analyse(SCALE, () => ({ release: -200 }), {
      pedals: [
        { value: 127, at: 0 },
        // Up half way.
        { value: 0, at: (500 + 4000) * 10 },
      ],
    })
    expect(only(SCALE, loops).releases).toMatchObject({ inTime: 0, early: 16, earlyPedalled: 8 })
  })

  it('a repeated note, let go to be pressed again, is in time', () => {
    const song = songOf(Array.from({ length: 16 }, (_, i): Written => [i, 60, 'R', 0.98]))
    const { loops } = analyse(song, () => ({ release: -50 }))
    expect(only(song, loops).releases).toMatchObject({ inTime: 16, early: 0 })
  })

  it('very short notes have at least 40 ms', () => {
    const song = songOf(Array.from({ length: 16 }, (_, i): Written => [i, 60 + i, 'R', 0.1]))
    const { loops } = analyse(song, (n) => ({ release: n.startSec < 4 ? 39 : 41 }))
    expect(only(song, loops).releases).toMatchObject({ inTime: 8, heldOver: 8 })
  })
})

/** Both hands on every beat of bars 1 to 4, the left a three-note chord on each bar. */
const TWO_HANDS = songOf([
  ...Array.from({ length: 16 }, (_, i): Written => [i, 72 + (i % 5), 'R']),
  ...[0, 4, 8, 12].flatMap((beat): Written[] => [
    [beat, 48, 'L'],
    [beat, 52, 'L'],
    [beat, 55, 'L'],
  ]),
  ...[2, 6, 10, 14].map((beat): Written => [beat, 50, 'L']),
])

describe('the hands together, and chords', () => {
  it('the left hand after the right is positive, before it negative', () => {
    const left = (late: number) =>
      analyse(TWO_HANDS, (n) => ({ late: n.hand === 'left' ? late : 10 }), { practising: 'both' })
    expect(only(TWO_HANDS, left(35).loops).together).toEqual({ middle: 25, spread: 0, count: 8 })
    expect(only(TWO_HANDS, left(-15).loops).together?.middle).toBe(-25)
  })

  it("practising one hand, the other isn't measured", () => {
    const { loops } = analyse(TWO_HANDS, () => ({}))
    expect(only(TWO_HANDS, loops)).toMatchObject({ together: null, chords: null })
    // Nor are its presses extra ones.
    expect(loops[0]?.extraBars).toEqual([])
  })

  it('a chord is as even as its notes are close, and only when it is whole', () => {
    const rolled = (n: AnalysisNote) => ({ late: n.midi === 52 ? 12 : n.midi === 55 ? 30 : 0 })
    const { loops } = analyse(TWO_HANDS, rolled, { practising: 'both' })
    expect(only(TWO_HANDS, loops).chords).toEqual({ middle: 30, spread: 0, count: 4 })
    const gap = analyse(TWO_HANDS, (n) => (n.midi === 52 && n.bar < 4 ? null : rolled(n)), {
      practising: 'both',
    })
    expect(only(TWO_HANDS, gap.loops).chords?.count).toBe(1)
    const notes = measureNotes([...loops, ...loops, ...loops], TWO_HANDS, BARS, 'both', RULES)
    const first = notes.filter((n) => TWO_HANDS.notes[n.note]?.startSec === 0)
    expect(first.map((n) => n.inChord?.middle)).toEqual([0, 12, 30, undefined])
  })
})

describe('loudness', () => {
  it('has a middle, a range and an evenness', () => {
    const { loops } = analyse(SCALE, (n) => ({ velocity: 60 + n.startSec * 4 }))
    const { loudness, shape } = only(SCALE, loops)
    expect(loudness).toMatchObject({ softest: 60, loudest: 90, middle: 75 })
    expect(loudness?.spread).toBeCloseTo(7.5)
    // This file is all one loudness: nothing to compare with.
    expect(shape).toBeNull()
  })

  it('is even hand by hand: a loud melody over a soft accompaniment is no unevenness', () => {
    const both = songOf(
      Array.from({ length: 16 }, (_, i): Written[] => [
        [i, 72 + (i % 8), 'R'],
        [i, 48 + (i % 8), 'L'],
      ]).flat(),
    )
    const { loops } = analyse(
      both,
      (n) => ({ velocity: n.hand === 'right' ? 100 + (n.bar % 2) * 4 : 60 }),
      { practising: 'both' },
    )
    const { loudness, loudnessByHand } = only(both, loops)
    expect(loudness?.spread).toBeGreaterThan(15)
    expect(loudnessByHand.right?.spread).toBe(2)
    expect(loudnessByHand.left?.spread).toBe(0)
  })

  it("is compared with the song's shape, wherever its middle is", () => {
    const swell = (i: number) => 60 + (i < 8 ? i : 16 - i) * 5
    const song = songOf(
      Array.from({ length: 16 }, (_, i): Written => [i, 60 + i, 'R', 0.9, swell(i)]),
    )
    const softer = analyse(song, (n) => ({ velocity: n.velocity - 20 }))
    expect(only(song, softer.loops).shape).toMatchObject({ middle: 0, spread: 0 })
    const flat = analyse(song, () => ({ velocity: 80 }))
    expect(only(song, flat.loops).shape?.spread).toBeGreaterThan(5)
  })
})

describe('the pedal', () => {
  const pedals = [
    { value: 100, at: 0 },
    // Up 50 ms after bar 2 starts, for 100 ms.
    { value: 0, at: (500 + 2050) * 10 },
    { value: 100, at: (500 + 2150) * 10 },
  ]

  it('where it changed, for how long, and what was sounding', () => {
    const { loops } = analyse(SCALE, () => ({ release: -200 }), { pedals })
    const { pedal } = only(SCALE, loops)
    expect(pedal).toMatchObject({ changes: 1, upMs: 100, againstSong: null })
    expect(loops[0]?.pedal.ups[0]).toBeCloseTo(2.05)
    expect(pedal.downShare).toBeCloseTo(0.9875)
    expect(pedal.sounding).toBeGreaterThan(3)
    const bars = measureBars(loops, SCALE, BARS, 'right', RULES)
    expect(bars.map((b) => b.pedalChanged)).toEqual([0, 1, 0, 0])
  })

  it("against the file's own changes, where it has them", () => {
    const song = songOf(
      Array.from({ length: 16 }, (_, i): Written => [i, 60 + i, 'R']),
      { pedalIntervals: [{ channel: 0, startTick: 0, endTick: 4 * PPQ }] },
    )
    const { loops } = analyse(song, () => ({}), { pedals })
    expect(only(song, loops).pedal.againstSong?.middle).toBeCloseTo(50)
  })
})

describe('what is measured', () => {
  it('nothing of a loop without a match, or below the minimum', () => {
    const { times, loops } = analyse(
      SCALE,
      (n, pass) => (pass === 0 || (pass === 1 && n.bar > 1) ? null : {}),
      { times: 3 },
    )
    expect(times.map((t) => [t.pass, t.result])).toEqual([
      [1, 'below'],
      [2, 'measured'],
    ])
    expect(loops.map((l) => l.pass)).toEqual([2])
    expect(loops[0]?.startedAt).toBe(1_000_000 + 500 + 2 * 8000)
  })

  it('goes by the minimum set now: the take still has everything', () => {
    const { take, loops } = analyse(SCALE, (n) => (n.bar > 1 ? null : {}))
    expect(loops).toHaveLength(0)
    expect(analyseTake(take, SCALE, { ...OPTIONS, keepFrom: 25 }).loops).toHaveLength(1)
  })

  it("analyses milestone 17's takes too, which say which hands were silent", () => {
    const { practising: _, ...old } = analyse(SCALE, () => ({})).take
    expect(analyseTake({ ...old, youPlay: 'none' }, SCALE, OPTIONS).loops).toHaveLength(1)
  })

  it('a bar counts what was not played and what fits nothing, apart from its figures', () => {
    const { loops } = analyse(
      SCALE,
      // Beat 2 of bar 2 never; bar 4 hardly ever.
      (n) => (n.startSec === 2.5 || (n.bar === 4 && n.beat > 1) ? null : { late: 20 }),
      { times: 4, extra: [{ midi: 99, ms: 4100 }] },
    )
    const bars = measureBars(loops, SCALE, BARS, 'right', RULES)
    expect(bars.map((b) => [b.bar, b.enough, b.notPlayed, b.extra])).toEqual([
      [1, true, 0, 0],
      [2, true, 0.25, 0],
      [3, true, 0, 0.25],
      [4, false, 0.75, 0],
    ])
    expect(bars[1]?.attack).toEqual({ middle: 20, spread: 0, count: 12 })
    const notes = measureNotes(loops, SCALE, BARS, 'right', RULES)
    expect(notes[5]).toMatchObject({ loops: 4, played: 0, attack: null })
    expect(notes[0]).toMatchObject({ loops: 4, played: 4, attack: { middle: 20 } })
  })

  it('practising both, a bar has each hand apart too', () => {
    const { loops } = analyse(TWO_HANDS, (n) => ({ late: n.hand === 'left' ? 40 : 0 }), {
      times: 3,
      practising: 'both',
    })
    const [all, right, left] = measureBars(loops, TWO_HANDS, BARS, 'both', RULES)
    expect([all?.hand, right?.hand, left?.hand]).toEqual([null, 'right', 'left'])
    expect([right?.attack?.middle, left?.attack?.middle]).toEqual([0, 40])
    expect(all?.together?.middle).toBe(40)
    expect(left?.chords?.count).toBe(3)
    expect(right?.chords).toBeNull()
  })

  it('a session is its middle loop, and needs three', () => {
    const { loops } = analyse(SCALE, (_, pass) => ({ late: [10, 20, 90][pass] ?? 0 }), { times: 3 })
    const each = figures(SCALE, loops)
    expect(measureGroup(each)).toMatchObject({
      loops: 3,
      tempoPercent: 100,
      attack: 20,
      attackSpread: 0,
      tempoAverage: 100,
      together: null,
      releases: { inTime: 48 },
    })
    expect(measureGroup(each.slice(0, 2))).toMatchObject({ loops: 2, attack: null })
    expect(measureGroup([])).toBeNull()
  })

  it('a unison of both hands is one key', () => {
    const song = songOf([
      ...Array.from({ length: 16 }, (_, i): Written => [i, 60 + i, 'R']),
      [0, 60, 'L'],
    ])
    const { loops } = analyse(song, (n) => (n.hand === 'left' ? null : {}), {
      practising: 'both',
    })
    expect(loops[0]?.notes).toHaveLength(16)
    expect(measureNotes(loops, song, BARS, 'both', RULES)).toHaveLength(16)
  })
})
