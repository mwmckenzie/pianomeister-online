// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { CANON, type CanonPlayer, playedCanon, steadyRandom } from '../testing/playedCanon'
import { analyseTake } from './analyseTake'
import { causeOfSpread } from './causeOfSpread'
import { figureOf } from './figureOf'
import { findJumps } from './findJumps'
import { loopTempo } from './loopTempo'
import { timeThroughText } from './timeThroughText'

const LIMIT = 50

/** Bars 21 to 28 three times at 50%, each press up to `ms` around where `late` puts it. */
function session(ms: number, late: (atMs: number) => number, times = 3) {
  const random = steadyRandom(11)
  const player: CanonPlayer = (_, at) => ({ late: late(at) + (random() - 0.5) * 2 * ms })
  const take = playedCanon({ startBar: 21, endBar: 28 }, times, 50, player)
  const { loops } = analyseTake(take, CANON, { windowBeats: 0.25, keepFrom: 50 })
  expect(loops.length).toBe(times)
  return { loops, spread: figureOf(loops[0]?.attack ?? [])?.spread ?? 0 }
}
type Loops = ReturnType<typeof session>['loops']
const cause = (loops: Loops) => causeOfSpread(loops, CANON, LIMIT)
const mostlyPace = (loops: Loops) => cause(loops)?.kind === 'pace'
/** How far into the time through a bar starts, ms at 50%. */
const msAt = (bar: number) => {
  const start = (b: number) => CANON.notes.find((n) => n.bar === b)?.startSec ?? 0
  return (start(bar) - start(21)) * 2000
}
const from = (bar: number, by: number) => (ms: number) => (ms >= msAt(bar) - 1 ? by : 0)

describe('an attack spread that comes mostly from pace', () => {
  it.each([
    ['running ahead steadily', (ms: number) => -ms * 0.05],
    ['slowing down bit by bit', (ms: number) => (ms * ms) / 600_000],
    ['hurrying and waiting', (ms: number) => 500 * Math.sin(ms / 4000)],
  ])('%s', (_, late) => {
    const { loops, spread } = session(30, late)
    expect(spread).toBeGreaterThan(LIMIT)
    expect(mostlyPace(loops)).toBe(true)
  })

  it('not when the notes themselves are uneven, at the right tempo or a little off it', () => {
    const { loops, spread } = session(200, () => 0)
    expect(spread).toBeGreaterThan(LIMIT)
    expect(mostlyPace(loops)).toBe(false)
    expect(mostlyPace(session(200, (ms) => -ms * 0.005).loops)).toBe(false)
  })

  it('not within the limit, nor for being late all along', () => {
    expect(mostlyPace(session(20, () => 0).loops)).toBe(false)
    expect(mostlyPace(session(20, () => 600).loops)).toBe(false)
  })

  it('not with too few loops for a session', () => {
    expect(mostlyPace(session(30, (ms) => -ms * 0.05, 2).loops)).toBe(false)
  })
})

describe('an attack spread that comes mostly from pauses or jumps', () => {
  it("a pause isn't pace: its bar is named", () => {
    const { loops, spread } = session(30, from(25, 900))
    expect(spread).toBeGreaterThan(LIMIT)
    expect(cause(loops)).toEqual({
      kind: 'jumps',
      at: [{ bar: 25, ms: expect.closeTo(900, -2) as number, loops: 3 }],
    })
  })

  it('nor is a jump ahead, nor several pauses', () => {
    const ahead = cause(session(30, from(25, -900)).loops)
    expect(ahead).toMatchObject({ kind: 'jumps', at: [{ bar: 25 }] })
    const two = cause(session(30, (ms) => from(24, 800)(ms) + from(27, 800)(ms)).loops)
    expect(two).toMatchObject({ kind: 'jumps', at: [{ bar: 24 }, { bar: 27 }] })
  })

  it('a pause while running ahead: named only where it is most of it', () => {
    const slowing = (ms: number) => ms * 0.03
    const little = session(30, (ms) => slowing(ms) + from(25, 600)(ms)).loops
    expect(findJumps(little[0] as Loops[number], CANON)).toMatchObject([{ bar: 25 }])
    const much = session(30, (ms) => slowing(ms) * 0.2 + from(25, 1500)(ms)).loops
    expect(cause(much)).toMatchObject({ kind: 'jumps' })
  })

  it('steady or gradual playing has none, however fast', () => {
    for (const late of [
      (ms: number) => -ms * 0.08,
      (ms: number) => (ms * ms) / 600_000,
      (ms: number) => 500 * Math.sin(ms / 4000),
    ]) {
      for (const loop of session(30, late).loops) expect(findJumps(loop, CANON)).toEqual([])
    }
  })

  it('the same jump the time through names in its own line', () => {
    // Late in a long loop, so that it doesn't look like a drift there.
    const at = CANON.notes.find((n) => n.bar === 26)?.startSec ?? 0
    const take = playedCanon({ startBar: 5, endBar: 28 }, 1, 50, (n) => ({
      late: n.startSec >= at ? -700 : 0,
    }))
    const [loop] = analyseTake(take, CANON, { windowBeats: 0.25, keepFrom: 50 }).loops
    const tempo = loopTempo(loop as Loops[number], CANON)
    const line = timeThroughText({ at: 0, tempoPercent: 50, result: 'measured', spread: 0, tempo })
    const bars = findJumps(loop as Loops[number], CANON).map((j) => j.bar)
    expect(bars).toEqual([26])
    expect(line).toMatchObject({
      drift: expect.stringContaining('jumped 0.7 s ahead at bar 26') as string,
    })
  })
})
