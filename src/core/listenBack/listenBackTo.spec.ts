// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { applySustain } from '../sustain/applySustain'
import { PLAYED_FROM_MS, playedSong, playedTake } from '../testing/playedSong'
import { BarMap } from '../timing/BarMap'
import { TempoMap } from '../timing/TempoMap'
import type { ListenBack } from './ListenBack'
import { listenBackTo } from './listenBackTo'

const MINUET = playedSong('minuet-in-g.mid')
const LOOP = { startBar: 5, endBar: 8 }
const RULES = { windowBeats: 0.25, keepFrom: 50 }
const OWN = MINUET.song.notes.filter((n) => n.bar >= 5 && n.bar <= 8)
type Playing = Omit<Parameters<typeof playedTake>[0], 'song' | 'loop'>

function listen(playing: Playing, pass = 0, loop: typeof LOOP | null = LOOP, startBar = 5) {
  const take = playedTake({ song: MINUET.song, loop, ...playing })
  const back = listenBackTo(take, MINUET.source, MINUET.song, { pass, startBar }, RULES)
  if (back === null) throw new Error('no such time through')
  return back
}
const mapsOf = ({ song }: ListenBack) => ({
  bars: BarMap.fromSong(song, null),
  tempo: new TempoMap(song.ppq, song.tempoEvents),
})
/** Each press in real ms from where the time through's first bar starts. */
function heard(back: ListenBack) {
  const { tempo } = mapsOf(back)
  const start = tempo.tickToSeconds(back.song.passage?.startTick ?? 0)
  const ms = (tick: number) => Math.round((tempo.tickToSeconds(tick) - start) * 1000)
  return back.song.notes.map((n) => ({
    midi: n.midi,
    on: ms(n.startTick),
    off: ms(n.endTick),
    velocity: n.velocity,
    hand: back.handOf(n),
  }))
}
const near = (a: number, b: number) => Math.abs(a - b) <= 2

describe('listenBackTo', () => {
  it('has the presses as they were played, at the tempo played', () => {
    const late = (n: { midi: number }) => (n.midi % 7) * 10
    const back = listen({ tempoPercent: 60, inputOffsetMs: 40, late })
    const from = OWN[0]?.startSec ?? 0
    const expected = OWN.map((n) => ({
      midi: n.midi,
      on: ((n.startSec - from) * 1000) / 0.6 + late(n),
      velocity: n.velocity,
      hand: n.hand,
    })).sort((a, b) => a.on - b.on || a.midi - b.midi)
    const got = heard(back)
    expect(got.map((n) => [n.midi, n.velocity, n.hand])).toEqual(
      expected.map((n) => [n.midi, n.velocity, n.hand]),
    )
    expect(got.every((n, i) => near(n.on, expected[i]?.on ?? -1))).toBe(true)
    // 100% is the tempo it was played at.
    const { tempo } = mapsOf(back)
    expect(tempo.bpmAt(0)).toBeCloseTo(MINUET.song.tempoMap.bpmAt(0) * 0.6, 3)
    expect(back.tempoPercent).toBe(60)
    expect(back.at).toBe(1_000_000 + PLAYED_FROM_MS)
  })

  it("keeps the song's bar numbers, with all of it between the first and the last bar", () => {
    const back = listen({ late: () => -30 })
    const { bars } = mapsOf(back)
    expect(back.bars).toEqual(LOOP)
    expect([bars.firstBar, bars.barCount]).toEqual([5, 8])
    expect(bars.barStartTick(5)).toBe(0)
    expect(bars.barEndTick(8)).toBe(back.song.durationTicks)
    // The grid is where the song was: a note 30 ms early is before its bar line.
    const lead = back.song.passage?.startTick ?? 0
    expect(back.song.notes[0]?.startTick).toBeLessThan(lead)
    expect(lead % bars.ticksPerBeat(5)).toBe(0)
    expect(bars.barStartTick(6)).toBe(lead + 3 * back.song.ppq)
  })

  it.each([-150, -20, 0, 150, 400])(
    'puts each press in one time through, with playing %i ms late',
    (late) => {
      const passes = [0, 1, 2, 3, 4, 5].map((pass) =>
        listen({ times: 6, late: (n) => late + (n.midi % 5) * 4 }, pass),
      )
      expect(passes.map((p) => p.song.notes.length)).toEqual(passes.map(() => OWN.length))
    },
  )

  it('leaves at least a second before the first press', () => {
    const back = listen({ times: 2, late: () => -150 }, 1)
    const first = mapsOf(back).tempo.tickToSeconds(back.song.notes[0]?.startTick ?? 0)
    expect(first).toBeGreaterThanOrEqual(1)
  })

  it('gives a press that is no note the hand of the nearest written note, or the one practised', () => {
    const from = OWN[0]?.startSec ?? 0
    const left = OWN.find((n) => n.hand === 'left' && n.startSec > from + 1)
    const on = Math.round((PLAYED_FROM_MS + ((left?.startSec ?? 0) - from) * 1000 + 20) * 10)
    const slip = { midi: (left?.midi ?? 0) - 1, velocity: 50, on, off: on + 900 }
    const handOfSlip = (back: ListenBack) => heard(back).find((n) => n.velocity === 50)?.hand
    expect(handOfSlip(listen({ extra: [slip] }))).toBe('left')
    expect(handOfSlip(listen({ practising: 'right', extra: [slip] }))).toBe('right')
  })

  it("gives the other hand's note its own hand when one hand was practised", () => {
    const back = listen({ practising: 'right' })
    expect(new Set(heard(back).map((n) => n.hand))).toEqual(new Set(['right']))
    const from = OWN[0]?.startSec ?? 0
    const left = OWN.find((n) => n.hand === 'left' && n.startSec > from + 1)
    const on = Math.round((PLAYED_FROM_MS + ((left?.startSec ?? 0) - from) * 1000) * 10)
    const other = { midi: left?.midi ?? 0, velocity: 50, on, off: on + 900 }
    const both = heard(listen({ practising: 'right', extra: [other] }))
    expect(both.find((n) => n.velocity === 50)?.hand).toBe('left')
  })

  it('plays one that could not be lined up by the clock alone, all of it', () => {
    // The second of three is other notes altogether, as many as were written.
    const odd = [3, -4, 6, -2, 5]
    const other = OWN.map((n, i) => {
      const length = (OWN[OWN.length - 1]?.endSec ?? 0) - (OWN[0]?.startSec ?? 0)
      const at = length + (n.startSec - (OWN[0]?.startSec ?? 0))
      const on = Math.round((PLAYED_FROM_MS + at * 1000 + ((i * 97) % 300)) * 10)
      return { midi: n.midi + (odd[i % 5] ?? 1), velocity: 33, on, off: on + 2000 }
    })
    const playing: Playing = {
      times: 3,
      late: (_, time) => (time === 1 ? null : 0),
      extra: other,
    }
    const back = listen(playing, 1)
    expect(back.song.notes.length).toBeGreaterThanOrEqual(other.length - 2)
    expect(back.song.notes.every((n) => n.velocity === 33)).toBe(true)
    const last = Math.max(...heard(back).map((n) => n.on))
    expect(last).toBeGreaterThan(4000)
  })

  it('lets a held note ring until it was let go, and one bar past the end at most', () => {
    const held = (off: number | null) => ({ midi: 30, velocity: 50, on: 25_000, off })
    const ring = (off: number | null) => {
      const back = listen({ times: 2, extra: [held(off)] })
      const bar = mapsOf(back).bars.ticksPerBeat(8) * 3
      const note = back.song.notes.find((n) => n.velocity === 50)
      return ((note?.endTick ?? 0) - (back.song.passage?.endTick ?? 0)) / bar
    }
    const barMs = ((OWN[OWN.length - 1]?.beatSec ?? 0) * 3 * 1000) | 0
    const endMs = PLAYED_FROM_MS + barMs * 4
    expect(ring((endMs + barMs / 2) * 10)).toBeCloseTo(0.5, 1)
    expect(ring((endMs + barMs * 3) * 10)).toBeCloseTo(1, 5)
    expect(ring(null)).toBeCloseTo(1, 5)
  })

  it('has the pedal as it was, down from the start if it was already', () => {
    const at = (ms: number) => Math.round((PLAYED_FROM_MS + ms) * 10)
    const back = listen({
      pedals: [
        { value: 100, at: 10 },
        { value: 0, at: at(1000) },
        { value: 64, at: at(2000) },
        { value: 30, at: at(2500) },
        { value: 90, at: at(5000) },
      ],
    })
    const { song } = back
    const { tempo } = mapsOf(back)
    const zero = tempo.tickToSeconds(song.passage?.startTick ?? 0)
    const ms = (tick: number) => Math.round((tempo.tickToSeconds(tick) - zero) * 1000)
    const spans = song.pedalIntervals.map((p) => [ms(p.startTick), ms(p.endTick)])
    expect(spans[0]?.[1]).toBeCloseTo(1000, -1)
    expect(spans[1]?.map((v) => Math.round(v / 10) * 10)).toEqual([2000, 2500])
    expect(song.pedalIntervals[2]?.endTick).toBe(song.durationTicks)
    // And it holds the notes, as a song's pedal does.
    const rung = applySustain(song.notes, song.pedalIntervals)
    expect(rung.filter((n) => n.soundEndTick > n.endTick).length).toBeGreaterThan(2)
  })

  it('is one phrase of playing without a loop, with the bars it got to', () => {
    const back = listen({ bars: { startBar: 1, endBar: 11 } }, 0, null, 9)
    expect(back.bars).toEqual({ startBar: 9, endBar: 11 })
    const notes = MINUET.song.notes.filter((n) => n.bar >= 9 && n.bar <= 11)
    expect(back.song.notes).toHaveLength(notes.length)
  })

  it('follows a jump ahead inside a time through', () => {
    const sec = (bar: number) =>
      MINUET.song.tempoMap.tickToSeconds(MINUET.song.barMap.barStartTick(bar))
    const skipped = sec(7) - sec(6)
    const jumpAt = PLAYED_FROM_MS + (sec(6) - sec(5)) * 1000
    // Bar 5, then straight to bar 7.
    const back = listen({
      late: (n) => (n.bar === 6 ? null : n.bar > 6 ? -skipped * 1000 : 0),
      anchors: (made) => [
        ...made,
        { at: Math.round(jumpAt * 10), songSec: sec(7), rate: 1, reason: 'seek', countInEnd: null },
      ],
    })
    const { bars } = mapsOf(back)
    const count = (bar: number) =>
      back.song.notes.filter((n) => bars.tickToPosition(n.startTick + 5).bar === bar).length
    expect([5, 6, 7].map(count)).toEqual(
      [5, 6, 7].map((b) => (b === 6 ? 0 : OWN.filter((n) => n.bar === b).length)),
    )
  })

  it("keeps a song's tempo changes, meter and pickup", () => {
    const override = { timeSignature: { numerator: 2, denominator: 4 }, barOneStartTick: 480 }
    const { source, song } = playedSong('minuet-in-g.mid', override)
    const faster = {
      ...source,
      tempoEvents: [
        { tick: 0, microsPerQuarter: 500_000 },
        { tick: song.barMap.barStartTick(2), microsPerQuarter: 250_000 },
      ],
    }
    const tempoMap = new TempoMap(source.ppq, faster.tempoEvents)
    const take = playedTake({ song: { ...song, tempoMap }, loop: { startBar: 0, endBar: 3 } })
    const keys = { ...song, tempoMap }
    const back = listenBackTo(take, faster, keys, { pass: 0, startBar: 0 }, RULES)
    if (back === null) throw new Error('none')
    const { bars, tempo } = mapsOf(back)
    expect([bars.firstBar, bars.barCount, bars.beatsPerBar(1)]).toEqual([0, 3, 2])
    expect(bars.barStartTick(1) - (back.song.passage?.startTick ?? 0)).toBe(480)
    expect(tempo.bpmAt(bars.barStartTick(2) - 10)).toBe(120)
    expect(tempo.bpmAt(bars.barStartTick(2) + 10)).toBe(240)
  })

  it('has nothing for a time through the take does not have', () => {
    const take = playedTake({ song: MINUET.song, loop: LOOP })
    const at = (pass: number, startBar: number) =>
      listenBackTo(take, MINUET.source, MINUET.song, { pass, startBar }, RULES)
    expect([at(4, 5), at(0, 6), at(Number.NaN, 5)]).toEqual([null, null, null])
  })
})
