// @vitest-environment node
import { describe, expect, it } from 'vitest'

import type { HandPosition } from './HandPosition'
import { snapShortMoves } from './snapShortMoves'

const BEAT = 480
const position = (lo: number, start: number, end: number): HandPosition => ({
  hand: 'left',
  lo,
  hi: lo + 7,
  start,
  end,
  stretched: false,
})

describe('snapShortMoves', () => {
  it('joins the outlines of a move with less than an eighth of a beat free: no ribbon', () => {
    const positions = [position(48, 0, 900), position(55, 940, 1920)]
    const move = {
      hand: 'left' as const,
      from: { lo: 48, hi: 55 },
      to: { lo: 55, hi: 62 },
      start: 900,
      end: 940,
    }
    const out = snapShortMoves(positions, [move], () => BEAT)
    expect(out.moves[0]).toMatchObject({ start: 940, end: 940 })
    expect(out.positions.map((p) => [p.start, p.end])).toEqual([
      [0, 940],
      [940, 1920],
    ])
  })

  it('keeps a move with time for a ribbon', () => {
    const positions = [position(48, 0, 880), position(55, 940, 1920)]
    const move = {
      hand: 'left' as const,
      from: { lo: 48, hi: 55 },
      to: { lo: 55, hi: 62 },
      start: 880,
      end: 940,
    }
    expect(snapShortMoves(positions, [move], () => BEAT)).toEqual({ positions, moves: [move] })
  })
})
