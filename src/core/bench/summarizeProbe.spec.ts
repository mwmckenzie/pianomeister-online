// @vitest-environment node
import { describe, expect, it } from 'vitest'

import type { ProbeEvent } from '../probe/ProbeEvent'
import { summarizeProbe } from './summarizeProbe'

const message = (name: string, type: string, at: number, ms: number): ProbeEvent => ({
  kind: 'message',
  name,
  type,
  at,
  ms,
  depth: 0,
})
const span = (name: string, at: number, ms: number, depth = 1): ProbeEvent => ({
  kind: 'span',
  name,
  at,
  ms,
  depth,
})

describe('summarizeProbe (milestone 15)', () => {
  it("times from the window's start, negative before it; short ticks and spans counted, not listed", () => {
    const summary = summarizeProbe(
      [
        message('ticker', 'tick', 900, 0.4),
        span('tick: schedule', 900.1, 0.3),
        message('cages', 'cages', 1500, 1100),
        span('cages: quads right', 1500.5, 700),
        message('ticker', 'tick', 2601, 9),
      ],
      0,
      1000,
    )
    expect(summary.events.map((e) => [e.name, e.at, e.ms])).toEqual([
      ['cages', 500, 1100],
      ['cages: quads right', 500.5, 700],
      ['ticker', 1601, 9],
    ])
  })

  it('sums messages per worker, type and side of the window, the longest first', () => {
    const summary = summarizeProbe(
      [
        message('ticker', 'tick', 100, 1),
        message('ticker', 'tick', 200, 4),
        message('ticker', 'tick', 1200, 2),
        message('cages', 'cages', 1500, 1100),
      ],
      3,
      1000,
    )
    expect(summary.messages).toEqual([
      {
        worker: 'cages',
        type: 'cages',
        when: 'window',
        count: 1,
        totalMs: 1100,
        longestMs: 1100,
        longestAt: 500,
      },
      {
        worker: 'ticker',
        type: 'tick',
        when: 'before',
        count: 2,
        totalMs: 5,
        longestMs: 4,
        longestAt: -800,
      },
      {
        worker: 'ticker',
        type: 'tick',
        when: 'window',
        count: 1,
        totalMs: 2,
        longestMs: 2,
        longestAt: 200,
      },
    ])
    expect(summary.overflow).toBe(3)
  })

  it('a span listed with the message it is in: the message first, at the same start', () => {
    const summary = summarizeProbe(
      [span('cages: show', 1000, 5), message('cages', 'cages', 1000, 6)],
      0,
      0,
    )
    expect(summary.events.map((e) => e.name)).toEqual(['cages', 'cages: show'])
  })
})
