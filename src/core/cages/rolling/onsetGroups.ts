import { PIANO_HIGH } from '../PIANO_HIGH'
import { PIANO_LOW } from '../PIANO_LOW'
import type { OnsetGroup } from './OnsetGroup'
import type { PlannerNote } from './PlannerNote'

/** Onsets this close (seconds) to a group's first are one group, as in the split. */
const CHORD_SECONDS = 0.03

const clampKey = (midi: number) => Math.min(PIANO_HIGH, Math.max(PIANO_LOW, midi))
/** A note's sounding end: zero-length notes last one tick (as By bar). */
const endOf = (note: PlannerNote) => Math.max(note.endTick, note.startTick + 1)

/**
 * One hand's notes as onset groups (milestone 11.5), in time order: what sounds at each, how
 * long its shape is held, and how free the hand was before it. `seconds` maps ticks to time
 * (the 30 ms window); `beats` measures a tick span in the bar map's beats.
 */
export function onsetGroups(
  notes: readonly PlannerNote[],
  seconds: (tick: number) => number,
  beats: (from: number, to: number) => number,
): OnsetGroup[] {
  const sorted = [...notes].sort((a, b) => a.startTick - b.startTick || a.midi - b.midi)
  const clusters: PlannerNote[][] = []
  let first = -Infinity
  for (const note of sorted) {
    const at = seconds(note.startTick)
    const last = clusters[clusters.length - 1]
    if (last !== undefined && at - first <= CHORD_SECONDS) last.push(note)
    else {
      clusters.push([note])
      first = at
    }
  }
  const out: OnsetGroup[] = []
  // Notes started in earlier groups, for what is held and when the hand was last released.
  let earlier: PlannerNote[] = []
  let lastRelease = -Infinity
  clusters.forEach((onsets, i) => {
    const tick = (onsets[0] as PlannerNote).startTick
    const held = earlier.filter((n) => endOf(n) > tick)
    for (const n of earlier) if (endOf(n) <= tick) lastRelease = Math.max(lastRelease, endOf(n))
    const sounding = [...onsets, ...held]
    const pitches = sounding.map((n) => clampKey(n.midi))
    const next = clusters[i + 1]?.[0]?.startTick ?? Infinity
    const holdEnd = Math.min(next, Math.max(...sounding.map(endOf)))
    out.push({
      tick,
      low: Math.min(...pitches),
      high: Math.max(...pitches),
      onsets,
      held,
      holdBeats: beats(tick, Math.max(tick, holdEnd)),
      freeBeats:
        held.length > 0 ? 0 : lastRelease === -Infinity ? Infinity : beats(lastRelease, tick),
    })
    earlier = [...held, ...onsets]
  })
  return out
}
