import type { GroupFigures } from './GroupFigures'
import type { MeasureValues } from './MeasureValues'

/** A session's or a period's figures as values to follow over time. */
export function groupValues(group: GroupFigures): MeasureValues {
  return {
    attack: group.attack,
    attackSpread: group.attackSpread,
    release: group.release,
    releaseSpread: group.releaseSpread,
    tempoVariation: group.tempoVariation,
    tempoDrift: group.tempoDrift,
    loudness: group.loudness,
    loudnessSpread: group.loudnessSpread,
    loudnessRight: group.loudnessRight,
    loudnessLeft: group.loudnessLeft,
    together: group.together,
    togetherSpread: group.togetherSpread,
    chords: group.chords,
    pedalChanges: group.pedalChanges,
    pedalUpMs: group.pedalUpMs,
  }
}
