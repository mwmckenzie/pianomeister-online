import { describe, expect, it } from 'vitest'

import type { ClockSample } from './BenchResult'
import { summarizeClock } from './summarizeClock'

/** Readings every 100 ms; `audioAt(i)` gives the audio clock (s) at reading i. */
function trace(
  count: number,
  audioAt: (i: number) => number,
  extra: (i: number) => Partial<ClockSample> = () => ({}),
): ClockSample[] {
  return Array.from({ length: count }, (_, i) => ({
    wall: 1000 + i * 100,
    audio: audioAt(i),
    outAudio: null,
    outWall: null,
    baseLatencyMs: null,
    outputLatencyMs: null,
    underruns: null,
    underrunMs: null,
    ...extra(i),
  }))
}

describe('summarizeClock', () => {
  it('needs two readings', () => {
    expect(summarizeClock([])).toBeNull()
    expect(summarizeClock(trace(1, () => 0))).toBeNull()
  })

  it('a clock in step with the wall: rate 1, nothing lost', () => {
    const s = summarizeClock(trace(101, (i) => 5 + i * 0.1))
    expect(s).toMatchObject({
      samples: 101,
      rate: 1,
      stalls: 0,
      stalledMs: 0,
      evenLossMs: 0,
      catchUps: 0,
      outputRate: null,
      outputLagMs: null,
      underruns: null,
    })
  })

  it('an evenly slow clock loses time without stalls', () => {
    // 80 % speed: 20 ms lost every 100 ms, under the stall margin.
    const s = summarizeClock(trace(101, (i) => i * 0.08))
    expect(s?.rate).toBe(0.8)
    expect(s?.stalls).toBe(0)
    expect(s?.evenLossMs).toBe(2000)
  })

  it('a clock that stops counts one stall per stop, with its length', () => {
    // Stops for 500 ms from reading 10, and for 200 ms from reading 50.
    const stopped = (i: number) => (i <= 10 ? 0 : i <= 15 ? 5 : i <= 50 ? 5 : i <= 52 ? 7 : 7)
    const s = summarizeClock(trace(101, (i) => (i - stopped(i)) * 0.1))
    expect(s?.stalls).toBe(2)
    expect(s?.stalledMs).toBe(700)
    expect(s?.longestStallMs).toBe(500)
    expect(s?.evenLossMs).toBe(0)
    expect(s?.rate).toBe(0.93)
  })

  it('a buffer-sized step that the next reading makes up is not a stall', () => {
    // currentTime moves in 40 ms buffers: one reading behind, the next caught up.
    const s = summarizeClock(trace(11, (i) => i * 0.1 - (i === 5 ? 0.04 : 0)))
    expect(s?.stalls).toBe(0)
    expect(s?.catchUps).toBe(1)
    expect(s?.rate).toBe(1)
  })

  it('compares the speaker with currentTime, and counts underruns over the cell', () => {
    const s = summarizeClock(
      trace(
        11,
        (i) => i * 0.1,
        (i) => ({
          // The speaker at 90 % speed, from 40 ms behind; its timestamp 20 ms old: lag 20 + 10i ms.
          outAudio: i * 0.09 - 0.04,
          outWall: 1000 + i * 100 - 20,
          baseLatencyMs: 10,
          outputLatencyMs: i < 6 ? 40 : 60,
          underruns: 3 + Math.floor(i / 5),
          underrunMs: 30 + i * 2,
        }),
      ),
    )
    expect(s?.outputRate).toBe(0.9)
    expect(s?.outputLagMs).toBe(70)
    expect(s?.outputLagMaxMs).toBe(120)
    expect(s?.underruns).toBe(2)
    expect(s?.underrunMs).toBe(20)
    expect(s?.baseLatencyMs).toBe(10)
    expect(s?.outputLatencyMs).toBe(40)
  })
})
