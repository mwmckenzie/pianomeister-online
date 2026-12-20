// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'

import { EventBus } from '../events/EventBus'
import type { HandNote } from '../hands/HandNote'
import { FakeClock } from '../testing/FakeClock'
import { BarMap } from '../timing/BarMap'
import { TempoMap } from '../timing/TempoMap'
import { Transport } from '../transport/Transport'
import type { TransportEvents } from '../transport/TransportEvents'
import { anchorOf } from './anchorOf'
import { LiveMatcher } from './LiveMatcher'
import { matchTake } from './matchTake'
import type { PractisedHands } from './PractisedHands'
import type { SongKey } from './SongKey'
import type { Take } from './Take'
import { TakeJudge } from './TakeJudge'
import { takeUnits } from './takeUnits'
import { makeTake } from '../testing/makeTake'
import { packTakeInput } from './packTakeInput'
import { TakeRecorder, type TakeSetup } from './TakeRecorder'
import { unpackTakeInput } from './unpackTakeInput'

// 480 ppq, 4/4, 120 BPM: a beat is 0.5 s and a bar is 2 s.
const PPQ = 480
const BAR = 1920

/** Four bars, a right-hand note on every beat from middle C up, a left-hand C3 on each bar. */
const NOTES: HandNote[] = Array.from({ length: 16 }, (_, i) => i).flatMap((beat) => {
  const note = (midi: number, hand: 'right' | 'left'): HandNote => ({
    id: `${hand}${beat}`,
    track: 0,
    channel: 0,
    midi,
    hand,
    velocity: 90,
    startTick: beat * PPQ,
    endTick: beat * PPQ + 400,
    soundEndTick: beat * PPQ + 400,
  })
  return beat % 4 === 0 ? [note(60 + beat, 'right'), note(48, 'left')] : [note(60 + beat, 'right')]
})
const KEYS: SongKey[] = NOTES.map((n) => ({ ...n, startSec: n.startTick / PPQ / 2, beatSec: 0.5 }))

const SETUP: TakeSetup = {
  id: 'r1',
  profileId: 'p',
  songId: 's',
  bookmarkId: null,
  startedAt: 0,
  practising: 'right',
  tempoPercent: 100,
  loop: null,
  hands: new Uint8Array(),
  inputOffsetMs: 0,
}

describe('takes', () => {
  let clock: FakeClock
  let transport: Transport
  let recorder: TakeRecorder
  let live: LiveMatcher

  beforeEach(() => {
    clock = new FakeClock(10)
    const bus = new EventBus<TransportEvents>()
    transport = new Transport({ clock, bus })
    recorder = new TakeRecorder()
    live = new LiveMatcher(transport)
    bus.on('timelineChange', ({ reason }) => {
      const anchor = anchorOf(transport, reason)
      if (anchor === null) return
      recorder.anchor(anchor)
      live.anchor(anchor)
    })
    bus.on('passStart', () => {
      const anchor = anchorOf(transport, 'wrap')
      if (anchor === null) return
      recorder.anchor(anchor)
      live.anchor(anchor)
    })
    transport.setSong({
      notes: NOTES,
      tempoMap: new TempoMap(PPQ, []),
      barMap: BarMap.fromSong({ ppq: PPQ, durationTicks: 4 * BAR, timeSignatureEvents: [] }, null),
      endTick: 4 * BAR,
    })
  })

  /** Advances in ticks of 25 ms, as the scheduler drives the transport. */
  function run(seconds: number): void {
    for (let left = Math.round(seconds * 40); left > 0; left--) {
      clock.advance(0.025)
      transport.update()
    }
  }
  function begin(setup: Partial<TakeSetup> = {}): void {
    transport.play()
    recorder.start({ ...SETUP, ...setup }, clock.now())
  }
  /** A press `ms` from now, held 100 ms; heard now, with no latency. */
  function press(midi: number, ms = 0): void {
    recorder.noteOn({ midi, velocity: 80 }, clock.now() + ms / 1000)
    recorder.noteOff(midi, clock.now() + ms / 1000 + 0.1)
  }
  /** The practised hand's notes that went by; the other's are matched beside them. */
  const own = (match: ReturnType<typeof matchTake>) => match.expected.filter((e) => !e.other)
  const take = () => {
    const [last] = recorder.flush(clock.now()).slice(-1)
    if (last === undefined) throw new Error('no take')
    return last
  }
  const judge = (midi: number, practised: PractisedHands = 'right', ms = 0) =>
    live.press(midi, clock.now() + ms / 1000, KEYS, practised)

  it('keeps what was played, and gives each press its song note and offset', () => {
    begin()
    press(60, 30)
    run(0.5)
    press(61, -20)
    press(99)
    run(0.5)
    recorder.end(clock.now())
    const stored = take()
    expect(stored.noteCount).toBe(3)
    expect(unpackTakeInput(stored.input).notes[0]).toEqual({
      midi: 60,
      velocity: 80,
      on: 5300,
      off: 6300,
    })
    const match = matchTake(stored, KEYS)
    expect(own(match).map((e) => e.midi)).toEqual([60, 61])
    expect(
      match.matches.map((m) => [
        match.expected[m.expected]?.midi,
        m.played,
        Math.round(m.offsetMs),
      ]),
    ).toEqual([
      [60, 0, 30],
      [61, 1, -20],
    ])
    expect(match.extra).toEqual([2])
  })

  it('practising both, matches both hands', () => {
    begin({ practising: 'both' })
    press(48, 10)
    press(60, 20)
    run(0.4)
    recorder.end(clock.now())
    const match = matchTake(take(), KEYS)
    expect(match.matches).toHaveLength(2)
    expect(match.missed).toEqual([])
    expect(match.extra).toEqual([])
  })

  it('addresses each loop pass, and never misses a note outside the loop', () => {
    transport.setLoop({ startBar: 2, endBar: 2 })
    begin({ loop: { startBar: 2, endBar: 2 } })
    // Pass 0: its first note only. Then the next pass's first note, 60 ms before the wrap.
    press(64)
    run(1.95)
    press(64, -10)
    run(0.05)
    run(1)
    press(66, 15)
    run(0.5)
    recorder.end(clock.now())
    const stored = take()
    expect(stored.anchors.map((a) => a.reason)).toEqual(['start', 'wrap'])
    const match = matchTake(stored, KEYS)
    expect(own(match).map((e) => [e.pass, e.midi])).toEqual([
      [0, 64],
      [0, 65],
      [0, 66],
      [0, 67],
      [1, 64],
      [1, 65],
      [1, 66],
    ])
    const matched = match.matches.map((m) => [
      match.expected[m.expected]?.pass,
      match.expected[m.expected]?.midi,
      Math.round(m.offsetMs),
    ])
    expect(matched).toEqual([
      [0, 64, 0],
      [1, 64, -60],
      [1, 66, 15],
    ])
    expect(match.missed.map((i) => match.expected[i]?.midi)).toEqual([65, 66, 67, 65])
  })

  it("a loop's end rounded to 0.1 ms doesn't bring in the note after it", () => {
    // Bar 1 of 3/4 at 126 bpm ends at 1.428571… s; D5 starts it and the next bar.
    const bar = (3 * 60) / 126
    const keys: SongKey[] = [
      { midi: 74, startSec: 0, hand: 'right', beatSec: 0.476 },
      { midi: 74, startSec: bar, hand: 'right', beatSec: 0.476 },
    ]
    const at = (pass: number) => Math.round((0.5 + pass * bar) * 10_000)
    const loop = makeTake({
      id: 'r',
      inputOffsetMs: 0,
      anchors: [0, 1, 2].map((pass) => ({
        at: at(pass),
        songSec: 0,
        rate: 1,
        reason: pass === 0 ? ('start' as const) : ('wrap' as const),
        countInEnd: null,
      })),
      end: at(3),
      input: packTakeInput({
        notes: [{ midi: 74, velocity: 80, on: at(1) - 300, off: null }],
        pedals: [],
      }),
    })
    const match = matchTake(loop, keys)
    expect(own(match).map((e) => [e.pass, e.note])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
    ])
    expect(match.matches.map((m) => m.expected)).toEqual([1])
  })

  it('a seek skips notes without missing them, and a new tempo moves the ones after it', () => {
    begin()
    press(60)
    run(0.25)
    transport.seekToBar(3)
    press(68)
    run(0.25)
    transport.setTempoPercent(50)
    run(0.5)
    press(69, 5)
    run(0.1)
    recorder.end(clock.now())
    const stored = take()
    expect(stored.anchors.map((a) => [a.reason, a.rate])).toEqual([
      ['start', 1],
      ['seek', 1],
      ['tempo', 0.5],
    ])
    const match = matchTake(stored, KEYS)
    expect(own(match).map((e) => e.midi)).toEqual([60, 68, 69])
    expect(match.matches.map((m) => Math.round(m.offsetMs))).toEqual([0, 0, 5])
    expect([match.missed, match.extra]).toEqual([[], []])
  })

  it('expects nothing during a count-in', () => {
    transport.setPreRoll({ beats: 4, mode: 'muted' })
    transport.seekToBar(2)
    begin()
    run(2)
    press(64)
    run(0.1)
    recorder.end(clock.now())
    const stored = take()
    expect(stored.anchors[0]?.countInEnd).toBe(2)
    const match = matchTake(stored, KEYS)
    expect(own(match).map((e) => e.midi)).toEqual([64])
    expect(match.missed).toEqual([])
  })

  it('the input offset is kept beside the notes, not taken off them', () => {
    begin({ inputOffsetMs: 40 })
    press(60, 45)
    run(0.2)
    recorder.end(clock.now())
    const stored = take()
    expect(unpackTakeInput(stored.input).notes[0]?.on).toBe(5450)
    expect(matchTake(stored, KEYS).matches[0]?.offsetMs).toBeCloseTo(5, 6)
  })

  it("a press that arrives after its stretch ended still goes to it, and a later one doesn't", () => {
    begin()
    run(0.5)
    recorder.start({ ...SETUP, id: 'r2', practising: 'both' }, clock.now())
    // The player hears 50 ms behind the clock.
    press(61, -30)
    expect(recorder.late).toBe(true)
    press(48, 30)
    const takes = recorder.flush(clock.now())
    expect(takes.map((t) => [t.id, unpackTakeInput(t.input).notes.map((n) => n.midi)])).toEqual([
      ['r1', [61]],
      ['r2', [48]],
    ])
    // Let go after the first take's end: held to its end.
    expect(unpackTakeInput((takes[0] as (typeof takes)[0]).input).notes[0]?.off).toBeNull()
    expect(recorder.late).toBe(false)
  })

  it('records nothing while paused, and makes no take without a note', () => {
    begin()
    run(0.5)
    transport.pause()
    recorder.end(clock.now())
    run(1)
    press(60)
    expect(recorder.flush(clock.now())).toEqual([])
  })

  it('a pedal held down from before is in the take', () => {
    recorder.pedal(127, clock.now())
    run(1)
    begin()
    press(60)
    recorder.pedal(0, clock.now() + 0.2)
    run(0.5)
    expect(unpackTakeInput(take().input).pedals).toEqual([
      { value: 127, at: 0 },
      { value: 0, at: 7000 },
    ])
  })

  it("a press of the other hand's note is neither a match nor an extra one", () => {
    begin()
    press(48)
    press(60)
    press(70)
    run(0.4)
    recorder.end(clock.now())
    const match = matchTake(take(), KEYS)
    expect(match.matches.map((m) => m.played)).toEqual([1])
    expect(match.extra).toEqual([2])
    expect(match.missed).toEqual([])
  })

  it('a window is a quarter of the beat at the tempo played, and at least 100 ms', () => {
    const offsets = (rate: number, beatSec: number, ms: number[]) =>
      ms.map((late) => {
        const keys: SongKey[] = [{ midi: 60, startSec: 1, hand: 'right', beatSec }]
        const at = 5000 + Math.round((1 / rate + late / 1000) * 10_000)
        const one = makeTake({
          id: 'w',
          inputOffsetMs: 0,
          anchors: [{ at: 5000, songSec: 0, rate, reason: 'start', countInEnd: null }],
          end: 90_000,
          input: packTakeInput({
            notes: [{ midi: 60, velocity: 80, on: at, off: null }],
            pedals: [],
          }),
        })
        return matchTake(one, keys).matches.length
      })
    // A beat of 0.8 s at 50 % is 1.6 s: 400 ms.
    expect(offsets(0.5, 0.8, [-401, -399, 399, 401])).toEqual([0, 1, 1, 0])
    expect(offsets(1, 0.2, [-101, -99, 99, 101])).toEqual([0, 1, 1, 0])
  })

  it('a window never reaches the next note of the same pitch', () => {
    const keys: SongKey[] = [0, 0.12].map((startSec) => ({
      midi: 60,
      startSec,
      hand: 'right',
      beatSec: 1,
    }))
    const on = (ms: number) => ({ midi: 60, velocity: 80, on: 5000 + ms * 10, off: null })
    const match = matchTake(
      makeTake({
        id: 'w',
        inputOffsetMs: 0,
        anchors: [{ at: 5000, songSec: 0, rate: 1, reason: 'start', countInEnd: null }],
        // Two presses for the second note: the first one isn't the first note, however free.
        input: packTakeInput({ notes: [on(120), on(125)], pedals: [] }),
      }),
      keys,
    )
    expect(match.matches.map((m) => [m.expected, m.played])).toEqual([[1, 0]])
    expect([match.missed, match.extra]).toEqual([[0], [1]])
  })

  it('going back starts a new time through, skipping ahead does not', () => {
    begin()
    run(1)
    transport.seekToBar(3)
    run(0.5)
    transport.seekToBar(1)
    run(0.5)
    press(99)
    recorder.end(clock.now())
    expect(own(matchTake(take(), KEYS)).map((e) => [e.pass, e.midi])).toEqual([
      [0, 60],
      [0, 61],
      [0, 68],
      [1, 60],
    ])
  })

  describe('what is kept of a take', () => {
    const barMap = BarMap.fromSong(
      { ppq: PPQ, durationTicks: 4 * BAR, timeSignatureEvents: [] },
      null,
    )
    const judge = (range: Take['loop']) =>
      new TakeJudge(KEYS, takeUnits(range, barMap, new TempoMap(PPQ, [])))
    const judged = (raw: Take, rules: { keepFrom?: number; everyLoop?: boolean } = {}) =>
      judge(raw.loop).judge(raw, { keepFrom: 50, windowBeats: 0.25, ...rules })
    const loop = { startBar: 2, endBar: 2 }
    /** One time through bar 2 (E, F, F♯, G, a beat apart), pressing the first `count`. */
    function through(count: number): void {
      for (let i = 0; i < 4; i++) {
        if (i < count) press(64 + i, 10)
        run(0.5)
      }
    }
    const pitches = (t: Take) => unpackTakeInput(t.input).notes.map((n) => n.midi)

    beforeEach(() => transport.setLoop(loop))

    it('each time through is judged alone: kept, only noted, or gone', () => {
      begin({ loop })
      through(4)
      // Two wrong notes: nothing matched.
      run(0.5)
      press(99)
      run(0.5)
      press(98)
      run(1)
      through(1)
      through(2)
      recorder.end(clock.now())
      const raw = take()
      const kept = judged(raw)
      const line = { startBar: 2, endBar: 2, total: 4 }
      expect(kept.loops).toEqual([
        { ...line, pass: 0, at: 5000, matched: 4, kept: true },
        { ...line, pass: 2, at: 45_000, matched: 1, kept: false },
        { ...line, pass: 3, at: 65_000, matched: 2, kept: true },
      ])
      expect(pitches(kept)).toEqual([64, 65, 66, 67, 64, 65])
      expect(kept.noteCount).toBe(6)
      // What's left matches as it did.
      expect(matchTake(kept, KEYS).matches.map((m) => [m.expected, m.offsetMs])).toEqual(
        matchTake(raw, KEYS)
          .matches.filter((m) => matchTake(raw, KEYS).expected[m.expected]?.pass !== 2)
          .map((m) => [m.expected, m.offsetMs]),
      )
      expect(judged(raw, { keepFrom: 25 }).loops?.map((l) => l.kept)).toEqual([true, true, true])
    })

    it('with nothing matched nothing is left', () => {
      begin({ loop })
      press(99)
      run(1)
      recorder.end(clock.now())
      expect(judged(take())).toMatchObject({ loops: [], noteCount: 0 })
    })

    it('a loop cut short is measured against all of it', () => {
      begin({ loop })
      press(64)
      run(0.3)
      recorder.end(clock.now())
      expect(judged(take()).loops).toEqual([
        { startBar: 2, endBar: 2, pass: 0, at: 5000, matched: 1, total: 4, kept: false },
      ])
    })

    it('counts only the hands practised', () => {
      begin({ loop, practising: 'left' })
      through(4)
      recorder.end(clock.now())
      // C3 on the bar wasn't played; the right hand's four notes don't count.
      expect(judged(take()).loops).toEqual([])
      transport.stop()
      begin({ id: 'r2', loop, practising: 'left' })
      press(48)
      run(1)
      recorder.end(clock.now())
      expect(judged(take()).loops).toMatchObject([{ matched: 1, total: 1, kept: true }])
    })

    it('a press just before the wrap stays with the loop it belongs to', () => {
      begin({ loop })
      run(1.95)
      press(64, -10)
      run(0.05)
      for (let i = 1; i < 4; i++) {
        run(0.5)
        press(64 + i)
      }
      run(0.1)
      recorder.end(clock.now())
      const kept = judged(take())
      expect(kept.loops).toMatchObject([{ pass: 1, matched: 4, kept: true }])
      expect(pitches(kept)).toEqual([64, 65, 66, 67])
    })

    it('without a loop, judges phrases of four bars', () => {
      const long = BarMap.fromSong(
        { ppq: PPQ, durationTicks: 10 * BAR, timeSignatureEvents: [] },
        { barOneStartTick: PPQ, timeSignature: { numerator: 4, denominator: 4 } },
      )
      const units = takeUnits(null, long, new TempoMap(PPQ, []))
      expect(units.map((u) => [u.startBar, u.endBar, u.startSec])).toEqual([
        [0, 4, 0],
        [5, 8, 8.5],
        [9, 10, 16.5],
      ])
      transport.setLoop(null)
      // The playhead stays at bar 2, where the loop was.
      begin()
      press(64)
      run(0.5)
      recorder.end(clock.now())
      expect(judged(take(), { keepFrom: 5 }).loops).toEqual([
        { startBar: 1, endBar: 4, pass: 0, at: 5000, matched: 1, total: 16, kept: true },
      ])
    })

    it("keeps the pedal's position where a kept loop starts", () => {
      begin({ loop })
      run(1)
      recorder.pedal(100, clock.now())
      run(1)
      through(4)
      recorder.end(clock.now())
      const { pedals } = unpackTakeInput(judged(take()).input)
      // Three windows of 125 ms before the second time through, at 2.5 s.
      expect(pedals).toEqual([{ at: 21_250, value: 100 }])
    })

    it('judged as it grows, comes out as judged once at the end', () => {
      begin({ loop })
      const growing = judge(loop)
      press(99)
      // 30 times through, each with another number of notes, off by up to 120 ms, and the pedal.
      for (let time = 0; time < 30; time++) {
        recorder.pedal(time % 3 === 0 ? 0 : 90, clock.now())
        for (let i = 0; i < 4; i++) {
          if ((time * 7 + i * 3) % 5 < time % 6) press(64 + i, ((time * 37 + i * 53) % 240) - 120)
          if (time % 4 === 1) press(64 + i, 200)
          run(0.5)
        }
        const now = take()
        expect(growing.judge(now, { keepFrom: 50, windowBeats: 0.25 })).toEqual(judged(now))
      }
      // Another minimum judges all of it again.
      const last = take()
      expect(growing.judge(last, { keepFrom: 100, windowBeats: 0.25 })).toEqual(
        judged(last, { keepFrom: 100 }),
      )
      const kept = judged(last).loops?.filter((l) => l.kept).length ?? 0
      expect(kept).toBeGreaterThan(5)
      expect(kept).toBeLessThan(25)
    })

    it('the developer switch keeps everything, and still says what would be kept', () => {
      begin({ loop })
      through(1)
      press(99)
      run(1)
      recorder.end(clock.now())
      const all = judged(take(), { everyLoop: true })
      expect(all.loops).toMatchObject([
        { matched: 1, kept: false },
        { matched: 0, kept: false },
      ])
      expect(all.everyLoop).toBe(true)
      expect(pitches(all)).toEqual([64, 99])
    })
  })

  describe('the live verdict, for the two optional effects', () => {
    it('is right once per note, and wrong where no note is near', () => {
      begin()
      run(0.1)
      expect(judge(60)).toBe('right')
      expect(judge(60)).toBe('wrong')
      expect(judge(70)).toBe('wrong')
      // Early, for the next beat.
      run(0.3)
      expect(judge(61)).toBe('right')
      expect(judge(62)).toBe('wrong')
    })

    it("says nothing of the other hand's notes, or with no song going", () => {
      expect(judge(60)).toBeNull()
      begin()
      expect(judge(48)).toBeNull()
      expect(judge(48, 'both')).toBe('right')
    })

    it('goes by both hands when both are practised', () => {
      begin()
      expect(judge(48, 'both')).toBe('right')
      expect(judge(60, 'both')).toBe('right')
      expect(judge(70, 'both')).toBe('wrong')
    })

    it('a loop gives its notes back each pass, and knows the next pass before it starts', () => {
      transport.setLoop({ startBar: 2, endBar: 2 })
      begin()
      expect(judge(64)).toBe('right')
      run(1.9)
      expect(judge(64)).toBe('right')
      expect(judge(64)).toBe('wrong')
      run(2)
      expect(judge(64)).toBe('right')
    })

    it('has the windows of the analysis, which end at the next note of the pitch', () => {
      begin()
      run(1)
      // A beat is 0.5 s: 125 ms either way.
      expect(judge(62, 'right', 130)).toBe('wrong')
      expect(judge(62, 'right', 120)).toBe('right')
      expect(judge(63, 'right', 370)).toBe('wrong')
      expect(judge(63, 'right', 380)).toBe('right')
    })

    /** A repeatable random number, 0 to 1. */
    const random = (seed: number) => () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }

    /** Presses as they come in a looped, sought and slowed stretch, with their verdicts. */
    function practise(seed: number, each: number, ms: number) {
      const next = random(seed)
      transport.setLoop({ startBar: 2, endBar: 3 })
      begin({ loop: { startBar: 2, endBar: 3 } })
      const verdicts: ReturnType<typeof judge>[] = []
      const played: { at: number; midi: number }[] = []
      const all: { at: number; midi: number }[] = []
      for (let i = 0; i < 100; i++) {
        if (i === 40) transport.setTempoPercent(70)
        if (i === 70) transport.seekToBar(2)
        const position = transport.position
        for (let n = 0; n < each; n++) {
          if (next() < 0.3) continue
          // A note near now, the other hand's, or a wrong one.
          const beat = Math.ceil(position * 2)
          const midi = next() < 0.15 ? 90 : next() < 0.15 ? 48 : 60 + beat
          const late = Math.round(((beat / 2 - position) * 1000) / (transport.tempoPercent / 100))
          const off = late + Math.round((next() * 2 - 1) * ms)
          const at = clock.now() + off / 1000
          const before = all.filter((p) => p.midi === midi).pop()
          // They come in order, as they're played.
          if (at < clock.now()) continue
          if (each === 1 && before !== undefined && at - before.at < 0.5) continue
          all.push({ at, midi })
          played.push({ at, midi })
        }
        played.sort((a, b) => a.at - b.at)
        // Each is judged when it comes, in order.
        while ((played[0]?.at ?? Infinity) <= clock.now() + 0.025) {
          const { at, midi } = played.shift() as (typeof played)[number]
          recorder.noteOn({ midi, velocity: 80 }, at)
          verdicts.push(live.press(midi, at, KEYS, 'right'))
        }
        run(0.25)
      }
      recorder.end(clock.now())
      const stored = take()
      const presses = unpackTakeInput(stored.input).notes
      return { verdicts, presses, match: matchTake(stored, KEYS) }
    }

    it('is what the analysis finds, with each note pressed once', () => {
      for (let seed = 1; seed <= 20; seed++) {
        transport.stop()
        const { verdicts, match, presses } = practise(seed, 1, 160)
        expect(presses).toHaveLength(verdicts.length)
        const matched = new Set(match.matches.map((m) => m.played))
        const extra = new Set(match.extra)
        expect(matched.size).toBeGreaterThan(10)
        expect(verdicts.map((v) => v === 'right')).toEqual(presses.map((_, i) => matched.has(i)))
        expect(verdicts.map((v) => v === 'wrong')).toEqual(presses.map((_, i) => extra.has(i)))
      }
    })

    it('with a note pressed again, the first is right and the note still counts', () => {
      let again = 0
      for (let seed = 1; seed <= 20; seed++) {
        transport.stop()
        const { verdicts, match, presses } = practise(seed, 3, 160)
        expect(presses).toHaveLength(verdicts.length)
        const matched = new Set(match.matches.map((m) => m.played))
        verdicts.forEach((verdict, i) => {
          if (verdict !== 'right' || matched.has(i)) return
          again++
          // The analysis took a nearer press for that note.
          const { midi, on } = presses[i] as (typeof presses)[number]
          const counted = match.matches.some((m) => {
            const note = match.expected[m.expected] as (typeof match.expected)[number]
            return note.midi === midi && Math.abs(on / 10 - note.atMs) <= note.lateMs + 1
          })
          expect(counted).toBe(true)
        })
      }
      expect(again).toBeGreaterThan(0)
    })

    it('says nothing during a count-in but knows the first note', () => {
      transport.setPreRoll({ beats: 4, mode: 'muted' })
      transport.seekToBar(2)
      begin()
      run(1)
      expect(judge(70)).toBeNull()
      run(0.9)
      expect(judge(64)).toBe('right')
    })
  })
})
