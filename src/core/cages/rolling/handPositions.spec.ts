// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { handPositions } from './handPositions'
import { onsetGroups } from './onsetGroups'
import type { PlannerNote } from './PlannerNote'

const seconds = (tick: number) => tick / 960
const beats = (from: number, to: number) => (to - from) / 480
const n = (midi: number, from: number, to: number): PlannerNote => ({
  midi,
  startTick: from * 480,
  endTick: to * 480,
})
/** Positions and moves (in beats) for notes and their windows, one per group. */
const run = (notes: PlannerNote[], windows: [number, number][]) => {
  const groups = onsetGroups(notes, seconds, beats)
  const out = handPositions(
    'right',
    groups,
    windows.map(([lo, hi]) => ({ lo, hi })),
    12,
  )
  return {
    positions: out.positions.map((p) => [p.lo, p.hi, p.start / 480, p.end / 480]),
    moves: out.moves.map((m) => [m.start / 480, m.end / 480]),
  }
}

describe('handPositions', () => {
  it('starts a move when the hand is free: its last note in the old position released', () => {
    expect(
      run(
        [n(60, 0, 1), n(62, 1, 1.5), n(72, 3, 4)],
        [
          [60, 65],
          [60, 65],
          [70, 75],
        ],
      ),
    ).toEqual({
      positions: [
        [60, 65, 0, 1.5],
        [70, 75, 3, 4],
      ],
      moves: [[1.5, 3]],
    })
  })

  it('records a legato move with no length', () => {
    expect(
      run(
        [n(60, 0, 1), n(72, 1, 2)],
        [
          [60, 65],
          [70, 75],
        ],
      ).moves,
    ).toEqual([[1, 1]])
  })

  it('lets a held note the new position covers sound on without holding the move back', () => {
    // 64 rings on into the new position (which covers it); 60 is released at 1.
    const out = run(
      [n(60, 0, 1), n(64, 0, 3), n(68, 2, 3)],
      [
        [60, 65],
        [63, 68],
      ],
    )
    expect(out.moves).toEqual([[1, 2]])
  })

  it('keeps the position over a rest, and joins a reshape without a move', () => {
    const out = run(
      [n(60, 0, 1), n(62, 6, 7), n(67, 7, 8)],
      [
        [60, 65],
        [60, 65],
        [60, 67],
      ],
    )
    expect(out).toEqual({
      positions: [
        [60, 65, 0, 7],
        [60, 67, 7, 8],
      ],
      moves: [],
    })
  })
})
