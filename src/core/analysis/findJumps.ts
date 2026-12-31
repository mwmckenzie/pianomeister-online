import type { AnalysisSong } from './AnalysisSong'
import { isJump } from './isJump'
import type { Jump } from './Jump'
import { largestStep } from './largestStep'
import type { LoopAnalysis } from './LoopAnalysis'
import { loopOnsets, type Onset } from './loopOnsets'
import { PACE } from './PACE'
import { STEP } from './STEP'
import { steadyPace } from './steadyPace'

/**
 * The jumps and pauses of a time through, in order: the steps its line names ("jumped 2.7 s ahead
 * at bar 94"), one after the other, each with those before it taken out. A steady pace is taken out
 * first: the line says nothing of a jump where there is a drift, and one long pause looks like one.
 */
export function findJumps(loop: LoopAnalysis, song: AnalysisSong): readonly Jump[] {
  const all = loopOnsets(loop, song)
  const [first] = all
  const last = all[all.length - 1]
  if (first === undefined || last === undefined) return []
  const pace = steadyPace(all)
  const share = (sec: number) => (sec - first.sec) / (last.sec - first.sec)
  let onsets: readonly Onset[] = all.map((o) => ({
    ...o,
    offsetMs: o.offsetMs - pace * (o.sec - first.sec),
  }))
  const jumps: Jump[] = []
  while (jumps.length < PACE.mostJumps) {
    const found = largestStep(onsets)
    if (found === null) break
    const { step, index, atOnceMs } = found
    const { sec, bar } = onsets[index] as Onset
    const at = share(sec)
    if (at <= STEP.settlingShare) {
      // The start settling: no jump, but there may be one after it.
      onsets = onsets.slice(index)
      continue
    }
    // By itself as large as a move must be to be told: hurrying and waiting come bit by bit.
    if (!isJump({ ...step, at }) || Math.abs(atOnceMs) < STEP.movedMs) break
    jumps.push({ bar, sec, ms: atOnceMs })
    onsets = onsets.map((o) => (o.sec < sec ? o : { ...o, offsetMs: o.offsetMs - atOnceMs }))
  }
  return jumps.sort((a, b) => a.sec - b.sec)
}
