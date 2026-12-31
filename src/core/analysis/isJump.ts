import type { OffsetStep } from './offsetStep'
import { STEP } from './STEP'

/** Whether a step is a jump ahead or a pause: large, within a few beats, and not the start settling. */
export function isJump({ at, beforeMs, afterMs, sudden }: OffsetStep): boolean {
  return sudden && at > STEP.settlingShare && Math.abs(afterMs - beforeMs) >= STEP.movedMs
}
