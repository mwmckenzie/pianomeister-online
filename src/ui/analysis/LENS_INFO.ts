import type { Lens } from '@/core/analysis/Lens'
import type { MeasureId } from '@/core/analysis/MeasureId'

interface LensInfo {
  readonly label: string
  /** The figure it follows over time, and how it's written. */
  readonly measure: MeasureId
  readonly name: string
  readonly unit: string
  /** ± for a spread. */
  readonly sign: '±' | ''
}

/** What each lens of the passage page shows (milestone 18, round 1). */
export const LENS_INFO: Readonly<Record<Lens, LensInfo>> = {
  attack: {
    label: 'Attack',
    measure: 'attackSpread',
    name: 'attack spread',
    unit: 'ms',
    sign: '±',
  },
  release: {
    label: 'Release',
    measure: 'release',
    name: 'release',
    unit: 'ms',
    sign: '',
  },
  tempo: {
    label: 'Tempo',
    measure: 'tempoVariation',
    name: 'tempo evenness',
    unit: '%',
    sign: '±',
  },
  pedal: {
    label: 'Pedal',
    measure: 'pedalChanges',
    name: 'pedal changes a loop',
    unit: '',
    sign: '',
  },
  loudness: {
    label: 'Loudness',
    measure: 'loudnessSpread',
    name: 'loudness evenness',
    unit: '',
    sign: '±',
  },
  together: {
    label: 'Hands together',
    measure: 'togetherSpread',
    name: 'hands together',
    unit: 'ms',
    sign: '±',
  },
  chords: {
    label: 'Chords',
    measure: 'chords',
    name: 'chord spread',
    unit: 'ms',
    sign: '',
  },
}
