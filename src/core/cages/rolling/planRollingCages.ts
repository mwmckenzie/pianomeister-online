import type { Hand } from '../../hands/Hand'
import type { Note } from '../../song/Note'
import type { BarMap } from '../../timing/BarMap'
import type { TempoMap } from '../../timing/TempoMap'
import { handPositions } from './handPositions'
import { handRests } from './handRests'
import { normalizeRollingSettings } from './normalizeRollingSettings'
import { onsetGroups } from './onsetGroups'
import { planHand } from './planHand'
import type { PlannerNote } from './PlannerNote'
import { resolveOverlaps } from './resolveOverlaps'
import type { RollingCages } from './RollingCages'
import type { RollingSettings } from './RollingSettings'

const HANDS: readonly Hand[] = ['right', 'left']

/**
 * A song's rolling hand cages (milestone 11.5, docs/milestones/m11-5.md): each hand planned
 * over its whole passage (natural shapes, efficient moves), its moves timed from when it is
 * free, then the hands kept apart. Pure; the hand comes only from `handOf` (hidden notes have
 * none). With a `region` (a loop) only its notes are planned, cut at its end: the plan inside a
 * loop never depends on notes outside it.
 */
export function planRollingCages<N extends Note>(
  notes: readonly N[],
  handOf: (note: N) => Hand | null,
  maps: { readonly tempoMap: TempoMap; readonly barMap: BarMap },
  settings: RollingSettings,
  region: { readonly startTick: number; readonly endTick: number } | null = null,
): RollingCages {
  const s = normalizeRollingSettings(settings)
  const { tempoMap, barMap } = maps
  const seconds = (tick: number) => tempoMap.tickToSeconds(tick)
  const beats = (from: number, to: number) =>
    (to - from) / barMap.ticksPerBeat(Math.max(barMap.firstBar, barMap.tickToPosition(from).bar))
  const byHand: Record<Hand, PlannerNote[]> = { right: [], left: [] }
  for (const note of notes) {
    const hand = handOf(note)
    if (hand === null) continue
    if (
      region !== null &&
      (note.startTick < region.startTick || note.startTick >= region.endTick)
    ) {
      continue
    }
    const endTick = region === null ? note.endTick : Math.min(note.endTick, region.endTick)
    byHand[hand].push({ midi: note.midi, startTick: note.startTick, endTick })
  }
  const planned = HANDS.map((hand) => {
    const groups = onsetGroups(byHand[hand], seconds, beats)
    return handPositions(hand, groups, planHand(groups, s).windows, s.maxStretch)
  })
  const resolved = resolveOverlaps(
    planned.flatMap((p) => p.positions),
    planned.flatMap((p) => p.moves),
    byHand,
  )
  return {
    ...resolved,
    rests: HANDS.flatMap((hand) =>
      handRests(
        resolved.positions.filter((p) => p.hand === hand),
        byHand[hand],
        barMap,
      ),
    ),
  }
}
