import type { Hand } from '../../hands/Hand'
import type { HandMove } from './HandMove'
import type { HandPosition } from './HandPosition'
import type { HandWindow } from './HandWindow'
import { isReshape } from './isReshape'
import type { OnsetGroup } from './OnsetGroup'
import type { PlannerNote } from './PlannerNote'

const endOf = (note: PlannerNote) => Math.max(note.endTick, note.startTick + 1)
const covers = (w: HandWindow, midi: number) => w.lo <= midi && midi <= w.hi

/**
 * One hand's positions and moves from its planned windows (milestone 11.5, steps 2 and 3).
 * Groups with the same window are one position; a rest keeps it. A reshape (isReshape) joins
 * two positions at the group where the shape changes. A move starts when the hand's last note
 * played in the old position is released (a note still sounding at the new position's first
 * onset, and covered by it, doesn't hold it back) and ends at that onset; under legato it has
 * no length. The last position ends with the hand's last note.
 */
export function handPositions(
  hand: Hand,
  groups: readonly OnsetGroup[],
  windows: readonly HandWindow[],
  maxStretch: number,
): { readonly positions: HandPosition[]; readonly moves: HandMove[] } {
  const runs: { window: HandWindow; groups: OnsetGroup[] }[] = []
  groups.forEach((group, i) => {
    const window = windows[i] as HandWindow
    const last = runs[runs.length - 1]
    if (last !== undefined && last.window.lo === window.lo && last.window.hi === window.hi) {
      last.groups.push(group)
    } else runs.push({ window, groups: [group] })
  })
  const positions: { window: HandWindow; start: number; end: number }[] = []
  const moves: HandMove[] = []
  runs.forEach((run, i) => {
    const start = (run.groups[0] as OnsetGroup).tick
    const before = runs[i - 1]
    const previous = positions[positions.length - 1]
    if (before !== undefined && previous !== undefined) {
      if (isReshape(before.window, run.window)) previous.end = start
      else {
        const blocking = before.groups
          .flatMap((g) => g.onsets)
          .filter((n) => !(endOf(n) > start && covers(run.window, n.midi)))
        const release = Math.max(previous.start, ...blocking.map(endOf))
        const moveStart = Math.min(release, start)
        previous.end = moveStart
        moves.push({ hand, from: before.window, to: run.window, start: moveStart, end: start })
      }
    }
    positions.push({ window: run.window, start, end: start })
  })
  const last = positions[positions.length - 1]
  if (last !== undefined) {
    last.end = Math.max(last.start, ...groups.flatMap((g) => [...g.onsets, ...g.held]).map(endOf))
  }
  return {
    positions: positions.map((p) => ({
      hand,
      lo: p.window.lo,
      hi: p.window.hi,
      start: p.start,
      end: p.end,
      stretched: p.window.hi - p.window.lo > maxStretch,
    })),
    moves,
  }
}
