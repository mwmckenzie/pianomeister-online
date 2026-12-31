import type { LoopFigures } from './LoopFigures'
import type { MeasureValues } from './MeasureValues'

/** One loop's figures as values to follow over time. */
export function loopValues(loop: LoopFigures): MeasureValues {
  return {
    attack: loop.attack?.middle ?? null,
    attackSpread: loop.attack?.spread ?? null,
    release: loop.release?.middle ?? null,
    releaseSpread: loop.release?.spread ?? null,
    tempoVariation: loop.tempo?.variation ?? null,
    tempoDrift: loop.tempo?.drift ?? null,
    loudness: loop.loudness?.middle ?? null,
    loudnessSpread: loop.loudness?.spread ?? null,
    loudnessRight: loop.loudnessByHand.right?.spread ?? null,
    loudnessLeft: loop.loudnessByHand.left?.spread ?? null,
    together: loop.together?.middle ?? null,
    togetherSpread: loop.together?.spread ?? null,
    chords: loop.chords?.middle ?? null,
    pedalChanges: loop.pedal.changes,
    pedalUpMs: loop.pedal.upMs,
  }
}
