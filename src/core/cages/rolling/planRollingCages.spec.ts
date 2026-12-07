// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { mulberry32 } from '../../bench/mulberry32'
import type { Hand } from '../../hands/Hand'
import type { Note } from '../../song/Note'
import { BarMap } from '../../timing/BarMap'
import { TempoMap } from '../../timing/TempoMap'
import { DEFAULT_ROLLING_SETTINGS } from './DEFAULT_ROLLING_SETTINGS'
import { planRollingCages } from './planRollingCages'
import type { RollingSettings } from './RollingSettings'

const PPQ = 480
const BEAT = PPQ
/** Channel 0 is the right hand, 1 the left, 9 a hidden one. */
const HAND: Record<number, Hand | null> = { 0: 'right', 1: 'left', 9: null }
const handOf = (n: Note) => HAND[n.channel] ?? null

const note = (midi: number, from: number, to: number, channel = 0): Note => ({
  id: `${channel}:${midi}:${from}`,
  track: 0,
  midi,
  channel,
  startTick: Math.round(from * BEAT),
  endTick: Math.round(to * BEAT),
  velocity: 80,
})
const R = (midi: number, from: number, to: number) => note(midi, from, to, 0)
const L = (midi: number, from: number, to: number) => note(midi, from, to, 1)

const maps = (bars = 16) => ({
  tempoMap: new TempoMap(PPQ, [{ tick: 0, microsPerQuarter: 500_000 }]),
  barMap: BarMap.fromSong(
    {
      ppq: PPQ,
      durationTicks: bars * 4 * BEAT,
      timeSignatureEvents: [{ tick: 0, numerator: 4, denominator: 4 }],
    },
    null,
  ),
})
const plan = (notes: readonly Note[], settings: Partial<RollingSettings> = {}, bars = 16) =>
  planRollingCages(notes, handOf, maps(bars), { ...DEFAULT_ROLLING_SETTINGS, ...settings })
/** A hand's positions as [lo, hi, start beat, end beat]. */
const positionsOf = (cages: ReturnType<typeof plan>, hand: Hand) =>
  cages.positions
    .filter((p) => p.hand === hand)
    .map((p) => [p.lo, p.hi, p.start / BEAT, p.end / BEAT])
const movesOf = (cages: ReturnType<typeof plan>, hand: Hand) =>
  cages.moves.filter((m) => m.hand === hand).map((m) => [m.start / BEAT, m.end / BEAT])

/** The mockup's passage (docs/design/m11-5): three bars of 4/4, both hands. */
const MOCKUP: readonly Note[] = [
  L(48, 0, 2),
  L(55, 2, 3),
  L(52, 3, 3.5),
  L(57, 4, 5),
  L(60, 5, 6),
  L(64, 6, 6.5),
  L(69, 7, 8),
  L(64, 8, 10),
  L(67, 10, 11),
  L(65, 11, 12),
  R(72, 0, 1),
  R(71, 1, 2),
  R(69, 2, 3),
  R(67, 3, 4),
  R(69, 4, 5),
  R(67, 5, 6),
  R(76, 6.5, 7),
  R(77, 7, 8),
  R(76, 8, 9),
  R(74, 9, 10),
  R(72, 10, 11),
  R(74, 11, 12),
]

describe('planRollingCages', () => {
  it('plans the mockup’s passage as drawn: early ribbons, one move not two, L waits for R', () => {
    const cages = plan(MOCKUP, {}, 3)
    expect(positionsOf(cages, 'left')).toEqual([
      [48, 55, 0, 3.5],
      [57, 64, 4, 6.5],
      [64, 69, 7, 12],
    ])
    expect(movesOf(cages, 'left')).toEqual([
      [3.5, 4],
      [6.5, 7],
    ])
    expect(positionsOf(cages, 'right')).toEqual([
      [67, 72, 0, 6],
      [72, 77, 6.5, 12],
    ])
    expect(movesOf(cages, 'right')).toEqual([[6, 6.5]])
    expect(cages.overlaps).toEqual([])
  })

  it('holds one comfortable cage over a long passage within a fifth, not a 12-semitone box', () => {
    const melody = [60, 62, 64, 65, 67, 65, 64, 62]
    const notes = Array.from({ length: 32 }, (_, i) => R(melody[i % 8] as number, i, i + 1))
    expect(positionsOf(plan(notes), 'right')).toEqual([[60, 67, 0, 32]])
  })

  it('stretches briefly for an octave, then closes again', () => {
    const notes = [
      ...[60, 62, 64, 62].map((m, i) => R(m, i, i + 1)),
      R(60, 4, 5),
      R(72, 4, 5),
      ...[64, 62, 60, 62].map((m, i) => R(m, 5 + i, 6 + i)),
    ]
    const right = plan(notes).positions
    const wide = right.filter((p) => p.hi - p.lo >= 12)
    expect(wide).toHaveLength(1)
    expect(((wide[0]?.end ?? 0) - (wide[0]?.start ?? 0)) / BEAT).toBeLessThanOrEqual(1)
    expect(right.every((p) => p.hi - p.lo >= 5)).toBe(true)
  })

  it('moves rather than holding a stretch over 10 semitones when free time allows', () => {
    // C4 and C5 alternating, with a rest between: each a short note.
    const notes = Array.from({ length: 8 }, (_, i) => R(i % 2 === 0 ? 60 : 72, i, i + 0.5))
    const cages = plan(notes)
    expect(cages.positions.filter((p) => p.hi - p.lo > 10)).toEqual([])
    expect(cages.moves.length).toBeGreaterThan(0)
  })

  it('makes one well-placed move for a run, not one per note', () => {
    const scale = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76]
    const notes = scale.map((m, i) => R(m, i / 2, (i + 1) / 2))
    expect(plan(notes).moves.length).toBeLessThanOrEqual(1)
  })

  it('moves the plan the expected way at both ends of the balance', () => {
    const notes = Array.from({ length: 16 }, (_, i) => R(i % 2 === 0 ? 60 : 70, i / 2, (i + 1) / 2))
    const moving = plan(notes, { balance: 0 })
    const stretching = plan(notes, { balance: 1 })
    const widest = (c: ReturnType<typeof plan>) => Math.max(...c.positions.map((p) => p.hi - p.lo))
    expect(moving.moves.length).toBeGreaterThan(stretching.moves.length)
    expect(widest(stretching)).toBeGreaterThan(widest(moving))
  })

  it('never draws a cage narrower than 5 semitones, under any settings', () => {
    const rand = mulberry32(5)
    for (let song = 0; song < 30; song++) {
      const notes = Array.from({ length: 40 }, () => {
        const from = Math.floor(rand() * 64) / 2
        return note(
          21 + Math.floor(rand() * 88),
          from,
          from + 0.5 + rand() * 2,
          rand() < 0.5 ? 0 : 1,
        )
      })
      const settings = {
        minWidth: rand() * 10 - 2,
        comfortSpan: rand() * 12,
        maxStretch: rand() * 20,
        balance: rand() * 1.4 - 0.2,
      }
      const cages = plan(notes, settings)
      expect(cages.positions.every((p) => p.hi - p.lo >= 5)).toBe(true)
      expect(cages.positions.every((p) => p.lo >= 21 && p.hi <= 108)).toBe(true)
    }
  })

  it('points spare room towards what comes next', () => {
    // Two notes a tone apart, then the line climbs: the 5-semitone cage leans up, so the next
    // passage needs no move.
    const notes = [R(60, 0, 1), R(62, 1, 2), R(64, 2, 3), R(65, 3, 4)]
    expect(positionsOf(plan(notes), 'right')).toEqual([[60, 65, 0, 4]])
  })

  it('draws a chord wider than the stretch at exactly its span, marked stretched', () => {
    const notes = [R(60, 0, 1), R(64, 1, 2), R(48, 2, 3), R(52, 2, 3), R(67, 2, 3), R(64, 3, 4)]
    const stretched = plan(notes).positions.filter((p) => p.stretched)
    expect(stretched.map((p) => [p.lo, p.hi])).toEqual([[48, 67]])
  })

  it('stops after the hand’s last note, and keeps the cage over a rest', () => {
    const notes = [R(60, 0, 1), R(64, 1, 2), R(62, 8, 9)]
    const cages = plan(notes)
    const [only, ...more] = cages.positions
    expect(more).toEqual([])
    expect([only?.hi && only.hi - only.lo, only?.start, (only?.end ?? 0) / BEAT]).toEqual([5, 0, 9])
    expect((only?.lo ?? 99) <= 60 && (only?.hi ?? 0) >= 64).toBe(true)
    expect(cages.rests.map((r) => [r.start / BEAT, r.end / BEAT])).toEqual([[4, 8]])
  })

  it('plans a loop region on its own: notes outside it change nothing inside', () => {
    const inside = [R(60, 4, 5), R(62, 5, 6), R(64, 6, 7), R(62, 7, 8)]
    const region = { startTick: 4 * BEAT, endTick: 8 * BEAT }
    const run = (outside: readonly Note[]) =>
      planRollingCages([...outside, ...inside], handOf, maps(), DEFAULT_ROLLING_SETTINGS, region)
    expect(run([R(84, 0, 4), R(86, 8, 12)])).toEqual(run([R(36, 0, 4), R(30, 8, 12)]))
    expect(positionsOf(run([]), 'right')).toEqual([[60, 65, 4, 8]])
  })

  it('ignores hidden notes', () => {
    const shown = [R(60, 0, 1), R(64, 1, 2)]
    expect(plan([...shown, note(100, 0, 2, 9)])).toEqual(plan(shown))
  })
})
