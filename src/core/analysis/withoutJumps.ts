import type { AnalysisSong } from './AnalysisSong'
import type { Jump } from './Jump'
import type { LoopAnalysis } from './LoopAnalysis'

/** The loop as if it had run on through its jumps and pauses. */
export function withoutJumps(
  loop: LoopAnalysis,
  jumps: readonly Jump[],
  song: AnalysisSong,
): LoopAnalysis {
  if (jumps.length === 0) return loop
  const attack = loop.notes.map((index, i) => {
    const sec = song.notes[index]?.startSec ?? 0
    const moved = jumps.reduce((sum, jump) => (jump.sec <= sec ? sum + jump.ms : sum), 0)
    return (loop.attack[i] as number) - moved
  })
  return { ...loop, attack }
}
