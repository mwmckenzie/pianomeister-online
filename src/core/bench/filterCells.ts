import type { BenchCell } from './BenchCell'

const words = (text: string): string[] => text.toLowerCase().split(/\s+/).filter(Boolean)

/**
 * The cells a filter names, in the suite's order: `bench:render --cells=` (milestone 11 Phase 4),
 * to measure or trace a few cells of a long suite. The filter is a list split by `,`; a cell is
 * kept when every word of one entry is its look ("classic"), its level, its segment, its round
 * ("r2") or a word of its probe. An empty filter keeps every cell.
 */
export function filterCells(cells: readonly BenchCell[], filter: string): readonly BenchCell[] {
  const entries = filter
    .split(',')
    .map(words)
    .filter((entry) => entry.length > 0)
  if (entries.length === 0) return cells
  return cells.filter((cell) => {
    const fields = new Set([
      cell.look.replace('builtin:', '').toLowerCase(),
      cell.quality.toLowerCase(),
      cell.segment.toLowerCase(),
      `r${cell.round}`,
      ...words(cell.probe ?? ''),
    ])
    return entries.some((entry) => entry.every((word) => fields.has(word)))
  })
}
