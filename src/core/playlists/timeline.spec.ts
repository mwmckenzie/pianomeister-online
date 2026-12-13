// @vitest-environment node
import { describe, expect, it } from 'vitest'

import type { HandNote } from '../hands/HandNote'
import { BarMap } from '../timing/BarMap'
import { TempoMap } from '../timing/TempoMap'
import { buildTimeline } from './buildTimeline'
import { GAP_AT_ZERO_SEC } from './GAP_AT_ZERO_SEC'
import { RELEASE_SEC } from './RELEASE_SEC'
import { songEndSec } from './songEndSec'
import { songStartTimes } from './songStartTimes'
import type { TimelineSource } from './TimelineSource'

const note = (start: number, end: number, midi = 60): HandNote => ({
  id: 'n',
  track: 0,
  midi,
  startTick: start,
  endTick: end,
  soundEndTick: end,
  velocity: 80,
  channel: 0,
  hand: 'right',
})

/** A song: `ppq`, one tempo (bpm), a meter, notes in ticks. */
function source(ppq: number, bpm: number, notes: HandNote[], meter = [4, 4]): TimelineSource {
  const tempoEvents = [{ tick: 0, microsPerQuarter: 60e6 / bpm }]
  return {
    song: {
      ppq,
      tempoEvents,
      timeSignatureEvents: [{ tick: 0, numerator: meter[0] ?? 4, denominator: meter[1] ?? 4 }],
      pedalIntervals: [],
    },
    tempoMap: new TempoMap(ppq, tempoEvents),
    notes,
  }
}

describe('songEndSec', () => {
  it('is the last release, not the file length', () => {
    const s = source(480, 120, [note(0, 480), note(960, 1920)])
    // 1920 ticks at 120 bpm = 2 s, plus the release.
    expect(songEndSec(s.notes, s.tempoMap)).toBeCloseTo(2 + RELEASE_SEC, 9)
    expect(songEndSec([], s.tempoMap)).toBe(0)
  })
})

describe('songStartTimes', () => {
  it('starts each song `crossfade` seconds before the previous one ends', () => {
    expect(songStartTimes([60, 90, 30], 2)).toEqual([0, 58, 146])
  })

  it('leaves a short gap at crossfade 0', () => {
    expect(songStartTimes([60, 90], 0)).toEqual([0, 60 + GAP_AT_ZERO_SEC])
  })

  it('never overlaps more than half of either song', () => {
    expect(songStartTimes([4, 90], 8)).toEqual([0, 2])
    expect(songStartTimes([90, 6], 8)).toEqual([0, 87])
  })
})

describe('buildTimeline', () => {
  // A: 120 bpm, 480 ppq, 4/4, notes to 4 s. B: 60 bpm, 960 ppq, 3/4.
  const a = source(480, 120, [note(0, 480), note(3840, 3840 + 480, 62)])
  const b = source(960, 60, [note(0, 960, 64), note(1920, 2880, 65)], [3, 4])
  const aEnd = songEndSec(a.notes, a.tempoMap)
  const [, bStart] = songStartTimes([aEnd, songEndSec(b.notes, b.tempoMap)], 2)
  const t = buildTimeline([
    { source: a, startSec: 0, deck: 0 },
    { source: b, startSec: bStart ?? 0, deck: 1 },
  ])
  const sec = (tick: number) => t.song.tempoMap.tickToSeconds(tick)

  it('keeps every note at its exact time, whatever each song’s PPQ and tempo', () => {
    const times = t.notes.map((n) => [n.midi, Number(sec(n.startTick).toFixed(6)), n.deck])
    expect(times).toEqual([
      [60, 0, 0],
      [64, Number((bStart ?? 0).toFixed(6)), 1],
      [62, 4, 0],
      [65, Number(((bStart ?? 0) + 2).toFixed(6)), 1],
    ])
  })

  it('takes the next song’s tempo from its start', () => {
    expect(t.song.tempoMap.bpmAt(t.song.tempoMap.secondsToTick(1))).toBeCloseTo(120, 6)
    expect(t.song.tempoMap.bpmAt(t.song.tempoMap.secondsToTick((bStart ?? 0) + 0.5))).toBeCloseTo(
      60,
      6,
    )
  })

  it('restarts bars at the next song, in its own meter', () => {
    const bTick = t.segments[1]?.startTick ?? 0
    const at = t.song.barMap.tickToPosition(bTick)
    expect(at.beat).toBe(1)
    expect(t.song.barMap.ticksPerBeat(at.bar)).toBe(960)
    expect(t.song.barMap.barEndTick(at.bar) - t.song.barMap.barStartTick(at.bar)).toBe(3 * 960)
  })

  it('says how each song is placed: its deck, its ticks, what still starts (rolling cages)', () => {
    // Song 1: notes at 0 s and 4.5 s (480 ticks a beat at 120 bpm), so it ends at 4.75 s.
    const first = source(480, 120, [note(0, 480), note(4320, 4560)])
    const second = source(96, 60, [note(0, 96)])
    const t = buildTimeline([
      { source: first, startSec: 0, deck: 0 },
      { source: second, startSec: 3, deck: 1 },
    ])
    const sec = (tick: number) => t.song.tempoMap.tickToSeconds(tick)
    const [a, b] = t.placements
    expect([a?.deck, b?.deck]).toEqual([0, 1])
    // Song 2's beat 1 (96 ticks at 60 bpm) is 4 s on the timeline; its notes land where its
    // placement says.
    expect(sec(b?.toTick(96) ?? -1)).toBeCloseTo(4, 9)
    expect(t.notes.filter((n) => n.deck === 1).map((n) => n.startTick)).toEqual([b?.toTick(0)])
    // From the middle of the overlap (3.875 s) song 1 starts nothing new.
    expect([a?.starts(0), a?.starts(4320)]).toEqual([true, false])
  })

  it('places each song’s hand cages with its notes, carrying the song’s deck', () => {
    const cage = (start: number, end: number) => ({
      barIndex: 1,
      startTick: start,
      endTick: end,
      low: 55,
      high: 62,
      carried: false,
    })
    // Song 1: PPQ 480 at 120 bpm (a bar = 2 s); song 2: PPQ 96 at 60 bpm, starting at 10 s.
    const first = {
      ...source(480, 120, [note(0, 480)]),
      handCages: { right: [cage(0, 1920)], left: [] },
    }
    const second = {
      ...source(96, 60, [note(0, 96)]),
      handCages: { right: [], left: [cage(96, 480)] },
    }
    const t = buildTimeline([
      { source: first, startSec: 0, deck: 0 },
      { source: second, startSec: 10, deck: 1 },
    ])
    const sec = (tick: number) => t.song.tempoMap.tickToSeconds(tick)
    const [right] = t.handCages.right
    expect([sec(right?.startTick ?? -1), sec(right?.endTick ?? -1), right?.deck]).toEqual([0, 2, 0])
    const [left] = t.handCages.left
    expect(sec(left?.startTick ?? -1)).toBeCloseTo(11, 9)
    expect(sec(left?.endTick ?? -1)).toBeCloseTo(15, 9)
    expect(left?.deck).toBe(1)
  })

  it('starts nothing new in the ending song after the middle of the overlap', () => {
    // 120 bpm, 480 PPQ: 960 ticks a second. Song 1 ends at 10 s (its release); song 2 enters at
    // 6 s, so the middle of the overlap is 8 s.
    const held = note(6720, 9120, 50) // 7–9.5 s, over the middle
    const middle = note(7680, 7700, 60) // at 8 s exactly
    const late = note(7690, 9120, 70)
    const cage = (start: number, end: number) => ({
      barIndex: 1,
      startTick: start,
      endTick: end,
      low: 50,
      high: 55,
      carried: false,
    })
    const first: TimelineSource = {
      ...source(480, 120, [held, middle, late]),
      handCages: { right: [cage(5760, 7680), cage(7690, 9120)], left: [] },
    }
    const second = source(480, 120, [note(0, 9600, 40), note(5000, 9600, 41)])
    const t = buildTimeline([
      { source: first, startSec: 0, deck: 0 },
      { source: second, startSec: 6, deck: 1 },
    ])
    expect(t.notes.map((n) => n.midi)).toEqual([40, 50, 60, 41])
    const sec = (tick: number) => t.song.tempoMap.tickToSeconds(tick)
    expect(sec(t.notes.find((n) => n.midi === 50)?.endTick ?? 0)).toBeCloseTo(9.5, 9)
    expect(t.handCages.right).toHaveLength(1)
    // The song's span is unchanged: the fade still ends at its last release.
    expect(t.segments[0]?.endSec).toBeCloseTo(10, 9)
  })

  it('keeps every note when the songs don’t overlap', () => {
    const song = source(480, 120, [note(0, 480), note(960, 1920)])
    const t = buildTimeline([
      { source: song, startSec: 0, deck: 0 },
      { source: song, startSec: 3.5, deck: 1 },
    ])
    expect(t.notes).toHaveLength(4)
  })

  it('describes each song’s span, and ends at the last release', () => {
    expect(t.segments.map((s) => s.deck)).toEqual([0, 1])
    expect(t.segments[0]?.endSec).toBeCloseTo(aEnd, 9)
    expect(sec(t.song.endTick)).toBeCloseTo(t.segments[1]?.endSec ?? 0, 6)
  })
})

describe("buildTimeline: bar lines from each song's own bar map", () => {
  // B has a quarter-note pickup in 3/4 (bar 1 at its tick 960), as LilyPond writes it: no short bar.
  const a = source(480, 120, [note(0, 480), note(3840, 3840 + 480, 62)])
  const bSong = source(960, 60, [note(0, 960, 64), note(960, 1920, 65)], [3, 4])
  const aEnd = songEndSec(a.notes, a.tempoMap)
  const [, bStart = 0] = songStartTimes([aEnd, songEndSec(bSong.notes, bSong.tempoMap)], 0)
  const build = (bar: TimelineSource['barMap']) =>
    buildTimeline([
      { source: a, startSec: 0, deck: 0 },
      { source: { ...bSong, barMap: bar }, startSec: bStart, deck: 1 },
    ])
  const barOneSec = bStart + 1 // B's bar 1: one beat at 60 bpm after its start
  const lineAt = (t: ReturnType<typeof buildTimeline>, sec: number) => {
    const tick = t.song.tempoMap.secondsToTick(sec)
    const pos = t.song.barMap.tickToPosition(tick)
    return pos.beat === 1 && pos.beatFraction < 1e-6
  }

  it("puts the next song's bar 1 where its first-bar offset puts it", () => {
    const map = BarMap.fromSong(
      {
        ppq: 960,
        durationTicks: 3 * 2880,
        timeSignatureEvents: [{ tick: 0, numerator: 3, denominator: 4 }],
        barOneStartTick: 960,
      },
      null,
    )
    const t = build(map)
    expect(lineAt(t, barOneSec)).toBe(true)
    expect(lineAt(t, barOneSec + 3)).toBe(true)
    // The pickup isn't a bar of its own: no line at the song's start.
    expect(lineAt(t, bStart)).toBe(false)
  })

  it('follows a meter override the same way', () => {
    const map = BarMap.fromSong(
      {
        ppq: 960,
        durationTicks: 3 * 2880,
        timeSignatureEvents: [{ tick: 0, numerator: 4, denominator: 4 }],
      },
      { timeSignature: { numerator: 3, denominator: 4 }, barOneStartTick: 960 },
    )
    const t = build(map)
    expect(lineAt(t, barOneSec)).toBe(true)
    const bar = t.song.barMap.tickToPosition(t.song.tempoMap.secondsToTick(barOneSec)).bar
    // The override's 3/4, not the file's 4/4.
    expect(t.song.barMap.beatsPerBar(bar)).toBe(3)
  })

  it('without a bar map, starts a bar at the song as before', () => {
    const t = build(undefined)
    expect(lineAt(t, bStart)).toBe(true)
    expect(lineAt(t, barOneSec)).toBe(false)
  })
})
