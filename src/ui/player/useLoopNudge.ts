import { onBeforeUnmount, shallowRef, type ShallowRef } from 'vue'

import { nudgeLoop } from '@/core/practice/nudgeLoop'
import type { LoopRange } from '@/core/transport/LoopRange'

import { KEY_SETTLE_MS } from '../input/KEY_SETTLE_MS'

/**
 * Loop nudges (brief decision 92): each nudge moves one end of the loop by a bar and shows the
 * new range at once (`pending`); the range applies, turning the loop on and jumping to its start,
 * once nudging pauses for KEY_SETTLE_MS, so a run of nudges is one jump. With the loop off,
 * nudges start from the last range.
 *
 * A command that uses the loop meanwhile decides at once: `settle` applies the nudge (Save, Play,
 * leaving the player), `cancel` drops it (issue #76). None leaves it waiting.
 */
export function useLoopNudge(options: {
  /** The loop that's on, else the range the loop button turns on. */
  readonly base: () => LoopRange
  readonly firstBar: () => number
  readonly lastBar: () => number
  readonly apply: (range: LoopRange) => void
}): {
  readonly pending: Readonly<ShallowRef<LoopRange | null>>
  nudge: (edge: 'start' | 'end', bars: number) => void
  settle: () => void
  cancel: () => void
} {
  const pending = shallowRef<LoopRange | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined

  /** Applies what's waiting now. */
  function settle(): void {
    clearTimeout(timer)
    timer = undefined
    const range = pending.value
    pending.value = null
    if (range !== null) options.apply(range)
  }

  function nudge(edge: 'start' | 'end', bars: number): void {
    const from = pending.value ?? options.base()
    const next = nudgeLoop(
      { start: from.startBar, end: from.endBar },
      edge,
      bars,
      options.firstBar(),
      options.lastBar(),
    )
    pending.value = { startBar: next.start, endBar: next.end }
    clearTimeout(timer)
    timer = setTimeout(settle, KEY_SETTLE_MS)
  }

  /** Another change to the loop wins over nudges still waiting. */
  function cancel(): void {
    clearTimeout(timer)
    timer = undefined
    pending.value = null
  }

  // Shown as the loop, so it's the loop on coming back.
  onBeforeUnmount(settle)
  return { pending, nudge, settle, cancel }
}
