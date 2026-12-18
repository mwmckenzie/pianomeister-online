import type { LoopRange } from '@/core/transport/LoopRange'

/** "Bars 17–32", "Bar 5", or "Full song". */
export function barsLabel(loop: LoopRange | null): string {
  if (loop === null) return 'Full song'
  if (loop.startBar === loop.endBar) return `Bar ${loop.startBar}`
  return `Bars ${loop.startBar}–${loop.endBar}`
}
