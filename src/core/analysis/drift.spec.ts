// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { CANON, type CanonPlayer, playedCanon, steadyRandom } from '../testing/playedCanon'
import { matchTake } from '../play/matchTake'
import { analyseTake } from './analyseTake'
import { DEFAULT_ANALYSIS_RULES as RULES } from './AnalysisRules'
import { driftAgrees } from './driftAgrees'
import { loopTempo } from './loopTempo'
import type { OffsetStep } from './offsetStep'
import { reportSong } from './reportSong'
import { timeThroughText } from './timeThroughText'

const OPTIONS = { windowBeats: 0.25, keepFrom: 50 }
const LOOP = { startBar: 21, endBar: 28 }
/** Presses land up to ±40 ms around where they are meant to. */
const human = (seed: number) => {
  const random = steadyRandom(seed)
  return () => (random() - 0.5) * 80
}
/** Playing `percent` faster than the song from the start of each time through. */
const ahead = (percent: number, ms: number) => ms / (1 + percent / 100) - ms

function analyse(player: CanonPlayer, times = 1, tempoPercent = 50) {
  const take = playedCanon(LOOP, times, tempoPercent, player)
  const analysis = analyseTake(take, CANON, OPTIONS)
  return { take, ...analysis, tempos: analysis.loops.map((l) => loopTempo(l, CANON)) }
}
const written = CANON.notes.filter((n) => n.bar >= LOOP.startBar && n.bar <= LOOP.endBar).length

describe('a player who drifts', () => {
  it.each([3, 5, 8])('is followed %i% ahead, afresh each time through', (percent) => {
    const jitter = human(1)
    const { times, loops, tempos } = analyse(
      (_, ms) => ({ late: ahead(percent, ms) + jitter() }),
      3,
    )
    expect(times.map((t) => t.result)).toEqual(['measured', 'measured', 'measured'])
    for (const loop of loops) expect(loop.notes.length).toBeGreaterThan(0.95 * written)
    for (const tempo of tempos) {
      expect(tempo?.drift).toBeCloseTo(percent, 0)
      expect(tempo?.caughtUp).toBe(false)
    }
    // Still told against the song: the last notes are as early as they were.
    const last = loops[0]?.attack.slice(-1)[0] ?? 0
    expect(last).toBeLessThan(-1000 * percent * 0.2)
  })

  it('falling behind is a drift the other way', () => {
    const { tempos } = analyse((_, ms) => ({ late: ahead(-4, ms) }))
    expect(tempos[0]?.drift).toBeCloseTo(-4, 0)
  })

  it('keeping to the tempo is none', () => {
    const jitter = human(2)
    const { tempos } = analyse(() => ({ late: jitter() }))
    expect(Math.abs(tempos[0]?.drift ?? 9)).toBeLessThan(0.3)
    expect(Math.abs(tempos[0]?.startMs ?? 99)).toBeLessThan(30)
  })

  it('wrong and missing notes on the way are not taken for right ones', () => {
    const jitter = human(3)
    const random = steadyRandom(4)
    let wrong = 0
    const { loops, tempos } = analyse((note, ms) => {
      const chance = random()
      if (chance < 0.1) return null
      const late = ahead(5, ms) + jitter()
      if (chance > 0.2) return { late }
      wrong++
      return { late, midi: note.midi + 1 }
    })
    const notes = loops[0]?.notes.length ?? 0
    expect(notes / written).toBeGreaterThan(0.72)
    expect(notes / written).toBeLessThan(0.88)
    expect(loops[0]?.extraBars.length).toBeGreaterThan(0.6 * wrong)
    expect(tempos[0]?.drift).toBeCloseTo(5, 0)
  })
})

describe('a start off the song', () => {
  /** `from` ms off, back with the song by the 16th second of about 38, then `percent` fast. */
  const settling = (from: number, percent: number, seed: number): CanonPlayer =>
    (() => {
      const jitter = human(seed)
      return (_, ms) => ({
        late:
          from * Math.max(0, 1 - ms / 16_000) + ahead(percent, Math.max(0, ms - 16_000)) + jitter(),
      })
    })()

  it.each([
    ['late', 900],
    ['early', -900],
  ])('%s and then steady: the start is told, and there is no drift', (_, from) => {
    const [tempo] = analyse(settling(from, 0, 5)).tempos
    expect(tempo?.caughtUp).toBe(true)
    expect(Math.abs(tempo?.drift ?? 9)).toBeLessThan(0.5)
    expect((tempo?.startMs ?? 0) / from).toBeGreaterThan(0.5)
  })

  it('late, back with the song, then running ahead: only what comes after counts', () => {
    const [tempo] = analyse(settling(900, 5, 7)).tempos
    expect(tempo?.caughtUp).toBe(false)
    expect(tempo?.drift).toBeCloseTo(5, 0)
    expect(tempo?.startMs).toBeGreaterThan(500)
    expect(tempo?.endMs).toBeLessThan(-500)
  })

  it('late and running ahead all along: it is a drift, past the song and on', () => {
    // As Matt played bars 21–28 at 60%: about 0.6 s late, then ahead to the end.
    const jitter = human(8)
    const [tempo] = analyse((_, ms) => ({ late: 800 + ahead(6, ms) + jitter() })).tempos
    expect(tempo?.caughtUp).toBe(false)
    expect(tempo?.drift).toBeCloseTo(6, 0)
    expect(tempo?.startMs).toBeGreaterThan(400)
    expect(tempo?.endMs).toBeLessThan(-800)
  })

  it('late from a slip in the first bars, though the first notes were on time', () => {
    const [tempo] = analyse((_, ms) => ({
      late: ms < 2500 ? 0 : Math.max(-900, 1000 - (ms - 2500) * 0.1),
    })).tempos
    expect(tempo?.startMs).toBeGreaterThan(400)
    expect(tempo?.drift).toBeGreaterThan(3)
  })

  it.each([
    ['late', 700],
    ['early', -700],
  ])('%s and kept to the end: no drift, and not caught up', (_, late) => {
    const [tempo] = analyse(() => ({ late })).tempos
    expect(tempo?.caughtUp).toBe(false)
    expect(tempo?.startMs).toBeCloseTo(late, 0)
    expect(tempo?.drift).toBeCloseTo(0, 1)
  })

  it('late and then falling further behind is a drift', () => {
    const [tempo] = analyse((_, ms) => ({ late: 500 + ahead(-3, ms) })).tempos
    expect(tempo?.caughtUp).toBe(false)
    expect(tempo?.drift).toBeCloseTo(-3, 0)
  })

  it('early, carried over from a time through that ran ahead, is handled the same way', () => {
    // The second starts where the first ended, eases back, and stays.
    const [first, second] = analyse(
      (_, ms, pass) => ({ late: pass === 0 ? ahead(3, ms) : -1100 * Math.max(0, 1 - ms / 12_000) }),
      2,
    ).tempos
    expect(first?.drift).toBeCloseTo(3, 0)
    expect(second?.startMs).toBeLessThan(-500)
    expect(second?.caughtUp).toBe(true)
  })
})

describe("a time through that can't be lined up", () => {
  /** The same number of keys from the same bars, in no order. */
  const lost = (): CanonPlayer => {
    const random = steadyRandom(6)
    const pitches = CANON.notes
      .filter((n) => n.bar >= LOOP.startBar && n.bar <= LOOP.endBar)
      .map((n) => n.midi)
    return (_, __, pass) =>
      pass === 1
        ? { midi: pitches[Math.floor(random() * pitches.length)] as number, late: random() * 900 }
        : {}
  }

  it('says so in words, with no figure at all, and takes nothing from the take', () => {
    const { take, times, loops } = analyse(lost(), 3)
    const before = Uint8Array.from(take.input)
    const again = analyseTake(take, CANON, OPTIONS)
    expect(times.map((t) => t.result)).toEqual(['measured', 'unclear', 'measured'])
    expect(times[1]).toEqual({
      pass: 1,
      startBar: 21,
      endBar: 28,
      at: times[1]?.at,
      result: 'unclear',
    })
    expect(loops.map((l) => l.pass)).toEqual([0, 2])
    expect(take.input).toEqual(before)
    expect(again).toEqual({ takeId: 'canon', times, loops })

    const { passage } = reportSong({
      song: CANON,
      takes: [take],
      analyses: [again],
      rules: RULES,
      gapMs: 1_800_000,
      holdLimitMs: 50,
      passage: 'song|21-28|both',
    })
    expect(passage).toMatchObject({ kept: 2, below: 0, unclear: 1 })
    const cell = passage?.sessions[0]?.cells[1]
    if (cell === undefined) throw new Error('no cell')
    expect(Object.keys(cell).sort()).toEqual(['at', 'result', 'tempoPercent'])
    expect(timeThroughText(cell)).toEqual({ instead: "Couldn't line this one up" })
    // The bars go by the two others alone.
    expect(passage?.barFigures.every((b) => b.notPlayed === 0)).toBe(true)
  })
})

describe('a high drift', () => {
  it('counts when the notes go by at that tempo', () => {
    const jitter = human(11)
    const { times, tempos } = analyse((_, ms) => ({ late: ahead(12, ms) + jitter() }))
    expect(times[0]?.result).toBe('measured')
    expect(tempos[0]?.drift).toBeCloseTo(12, 0)
    expect(tempos[0]?.intervals).toBeGreaterThan(10)
    expect(tempos[0]?.intervals).toBeLessThan(14)
  })

  it("can't be lined up when they go by at the song's own tempo", () => {
    // At the tempo throughout, but 0.8 s further ahead every 6 s, as if followed from place to place.
    const { take, times, loops } = analyse((_, ms) => ({ late: -800 * Math.floor(ms / 6000) }))
    const match = matchTake(take, CANON.notes)
    expect(match.matches.length).toBeGreaterThan(0.7 * written)
    expect(times.map((t) => t.result)).toEqual(['unclear'])
    expect(loops).toEqual([])
  })

  it('is checked over 10% only, against a quarter of the larger one', () => {
    expect(driftAgrees({ drift: 9.9, intervals: 30 })).toBe(true)
    expect(driftAgrees({ drift: 14.3, intervals: 16.5 })).toBe(true)
    expect(driftAgrees({ drift: 11.4, intervals: 22.4 })).toBe(false)
    expect(driftAgrees({ drift: -15, intervals: 15 })).toBe(false)
    expect(driftAgrees({ drift: 15, intervals: null })).toBe(false)
    expect(driftAgrees({ drift: null, intervals: 40 })).toBe(true)
  })
})

it('a late slip in a time through that kept to the tempo is told with its bar', () => {
  // 0.7 s ahead from bar 27 on: too late to tilt the whole much, and no drift.
  const from = CANON.notes.find((n) => n.bar === 27)?.startSec ?? 0
  const [tempo] = analyse((n) => ({ late: n.startSec >= from ? -700 : 0 })).tempos
  expect(tempo?.step).toMatchObject({ bar: 27, beforeMs: 0, afterMs: -700 })
})

it('a time through in words', () => {
  const cell = (
    startMs: number,
    drift: number | null,
    endMs: number,
    caughtUp = false,
    step: OffsetStep | null = null,
    limitMs = 5000,
  ) =>
    timeThroughText({
      at: 0,
      tempoPercent: 50,
      result: 'measured',
      spread: 30,
      tempo: { startMs, endMs, drift, caughtUp, step, limitMs },
    })
  expect(cell(600, 4.84, -1400)).toEqual({
    start: '0.6 s late',
    drift: 'then ran ahead: 1.4 s by the end (4.8% fast)',
  })
  expect(cell(-240, -2, 900)).toEqual({
    start: '240 ms early',
    drift: 'then fell behind: 0.9 s by the end (2.0% slow)',
  })
  expect(cell(1200, 2, 300)).toMatchObject({
    drift: 'then sped up: 300 ms late by the end (2.0% fast)',
  })
  expect(cell(-1200, -3, 10)).toMatchObject({
    drift: 'then slowed down: on time by the end (3.0% slow)',
  })
  expect(cell(1200, 0.2, 40, true)).toEqual({ start: '1.2 s late', drift: 'then caught up' })
  expect(cell(-1200, 0.2, 40, true)).toMatchObject({ drift: 'then eased back to the song' })
  expect(cell(700, 0.2, 700)).toMatchObject({ drift: 'then kept to the tempo' })
  expect(cell(0, 0.4, 0)).toEqual({ start: 'on time', drift: 'then kept to the tempo' })
  const step = (at: number, afterMs: number) => ({ bar: 92, at, beforeMs: 30, afterMs })
  expect(cell(0, 0.4, -2800, false, step(0.1, -2800))).toEqual({
    start: 'on time',
    drift: 'settled 2.8 s early, then kept to the tempo',
  })
  expect(cell(200, 0.4, -2500, false, step(0.8, -2500))).toMatchObject({
    drift: 'kept to the tempo until bar 92, then 2.5 s early to the end',
  })
  expect(cell(-1500, 14.3, -5100)).toEqual({
    start: '1.5 s early',
    drift: 'then ran ahead: more than 4.5 s ahead by the end',
  })
  // A short loop is followed less far.
  expect(cell(0, 9, -3600, false, null, 4000)).toMatchObject({
    drift: 'then ran ahead: more than 3.5 s ahead by the end',
  })
  expect(cell(0, -9, 4600)).toMatchObject({
    drift: 'then fell behind: more than 4.5 s behind by the end',
  })
  expect(cell(0, null, 0)).toMatchObject({ drift: 'too short to tell' })
})
