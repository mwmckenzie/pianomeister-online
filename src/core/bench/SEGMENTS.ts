import type { BenchCell, BenchSegment } from './BenchCell'

/** Seconds before a cell's numbers count: programs compile and the player settles. */
export const WARM_UP_SEC = 1.5

/** Seconds measured per segment. */
export const SEGMENT_SEC: Readonly<Record<BenchSegment, number>> = {
  dense: 5,
  normal: 5,
  light: 5,
  loop: 6,
  crossfade: 8,
  seamAhead: 13,
  pauseResume: 9,
  idle: 10,
  controls: 30,
}

/** A cell's setup (song, settings) and the pause before the next, roughly. */
const OVERHEAD_SEC = 0.6

/** Seconds a cell is measured: its own, or its segment's. */
export const measuredSec = (cell: Pick<BenchCell, 'segment' | 'seconds'>): number =>
  cell.seconds ?? SEGMENT_SEC[cell.segment]

export const cellSec = (cell: Pick<BenchCell, 'segment' | 'seconds'>): number =>
  WARM_UP_SEC + measuredSec(cell) + OVERHEAD_SEC
