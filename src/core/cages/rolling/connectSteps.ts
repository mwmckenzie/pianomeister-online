import type { CageOutline } from './CageOutline'
import { edgeAt } from './edgeAt'
import type { OutlinePoint } from './OutlinePoint'

/**
 * One outline, one shape (milestone 11.5, review round 6, point 3): where an edge steps so
 * that the keys before and after the step share none (a hand reaching over the other's, carved
 * down to its own note), the higher part's low edge comes down to the lower part's top, so the
 * outline stays one closed loop instead of falling into pieces with no move between them. Only
 * ever outwards, so no note is cut; the keys taken back are between crossing notes.
 */
export function connectSteps(outline: CageOutline): CageOutline {
  const lo = outline.lo.map((p) => ({ ...p }))
  const hi = outline.hi
  let changed = false
  for (let i = 0; i + 1 < lo.length; i++) {
    const before = lo[i] as OutlinePoint & { key: number }
    const after = lo[i + 1] as OutlinePoint & { key: number }
    if (before.tick !== after.tick) continue
    const t = before.tick
    // Whole keys, outwards (a sloped top may be part-way across one).
    const hiBefore = Math.floor(edgeAt(hi, t) + 1e-6)
    const hiAfter = Math.floor(edgeAt(hi, t, true) + 1e-6)
    if (after.key > hiBefore) {
      after.key = hiBefore
      changed = true
    } else if (before.key > hiAfter) {
      before.key = hiAfter
      changed = true
    }
  }
  return changed ? { ...outline, lo: lo.filter(notRepeated) } : outline
}

/** Drops a point equal to the one before it (a step that is no longer one). */
function notRepeated(p: OutlinePoint, i: number, all: readonly OutlinePoint[]): boolean {
  const q = all[i - 1]
  return q === undefined || q.tick !== p.tick || q.key !== p.key
}
