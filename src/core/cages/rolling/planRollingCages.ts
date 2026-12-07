import type { Hand } from '../../hands/Hand'
import type { Note } from '../../song/Note'
import type { BarMap } from '../../timing/BarMap'
import type { TempoMap } from '../../timing/TempoMap'
import { cageOutlines } from './cageOutlines'
import { handPositions } from './handPositions'
import type { HandTime } from './HandTime'
import { likelyWrongHand } from './likelyWrongHand'
import { normalizeRollingSettings } from './normalizeRollingSettings'
import type { OnsetGroup } from './OnsetGroup'
import type { PedalHold } from './PedalHold'
import { onsetGroups } from './onsetGroups'
import { planHand } from './planHand'
import type { PlannerNote } from './PlannerNote'
import { resolveOverlaps } from './resolveOverlaps'
import type { RollingCages } from './RollingCages'
import type { RollingSettings } from './RollingSettings'
import { strideJumps } from './strideJumps'

const HANDS: readonly Hand[] = ['right', 'left']

/**
 * A song's rolling hand cages (milestone 11.5, docs/milestones/m11-5.md): each hand planned
 * over its whole passage (natural shapes, efficient moves), its moves timed from when it is
 * free, then the hands kept apart, and the notes likely in the wrong hand found. Pure; the hand
 * comes only from `handOf` (hidden notes have none). With a `region` (a loop) only its notes
 * are planned, cut at its end: the plan inside a loop never depends on notes outside it.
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
  const barAt = (tick: number) => Math.max(barMap.firstBar, barMap.tickToPosition(tick).bar)
  const time: HandTime = {
    beat: (tick) => barMap.ticksPerBeat(barAt(tick)),
    bar: (tick) => barMap.barEndTick(barAt(tick)) - barMap.barStartTick(barAt(tick)),
  }
  const seconds = (tick: number) => tempoMap.tickToSeconds(tick)
  const beats = (from: number, to: number) => (to - from) / time.beat(from)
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
    byHand[hand].push({ midi: note.midi, startTick: note.startTick, endTick, id: note.id })
  }
  const groups = {} as Record<Hand, OnsetGroup[]>
  const planned = HANDS.map((hand) => {
    groups[hand] = onsetGroups(byHand[hand], seconds, beats, s.maxStretch)
    const windows = strideJumps(groups[hand], planHand(groups[hand], s).windows, s)
    return handPositions(hand, groups[hand], windows, s.maxStretch, time)
  })
  // When the hand lets go of each note it can't keep (the pedal holds the rest of it).
  const letGo = new Map<PlannerNote, number>()
  const pedalHolds: PedalHold[] = []
  for (const hand of HANDS) {
    for (const group of groups[hand]) {
      for (const n of group.released) {
        if (letGo.has(n)) continue
        letGo.set(n, group.tick)
        pedalHolds.push({ hand, id: n.id ?? '', midi: n.midi, from: group.tick, end: n.endTick })
      }
    }
  }
  const until = (n: PlannerNote) => letGo.get(n) ?? Infinity
  const rests = planned.flatMap((p) => p.rests)
  const resolved = resolveOverlaps(
    planned.flatMap((p) => p.positions),
    planned.flatMap((p) => p.moves),
    byHand,
    rests,
  )
  const reaches = planned.flatMap((p) => p.reaches)
  const beatTicks = (from: number, to: number) => barMap.beatTicksBetween(from, to)
  return {
    ...resolved,
    rests,
    reaches,
    pedalHolds,
    outlines: HANDS.flatMap((hand) =>
      cageOutlines(hand, resolved.positions, resolved.moves, reaches, byHand[hand], until, {
        beat: time.beat,
        beatTicks,
      }),
    ),
    likelyWrongHand: likelyWrongHand(groups, resolved.positions, rests, s),
  }
}
