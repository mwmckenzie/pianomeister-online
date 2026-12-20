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
  readonly caption: string
}

/** What each lens of the passage page shows (milestone 18, round 1). */
export const LENS_INFO: Readonly<Record<Lens, LensInfo>> = {
  attack: {
    label: 'Attack',
    measure: 'attackSpread',
    name: 'attack spread',
    unit: 'ms',
    sign: '±',
    caption:
      'Each dot is one press; the white line is the middle one. Dim dots are from earlier sessions.',
  },
  release: {
    label: 'Release',
    measure: 'release',
    name: 'release',
    unit: 'ms',
    sign: '',
    caption:
      'Each dot is when you let go. Hollow: early while the pedal held the sound. The grey band counts as in time.',
  },
  tempo: {
    label: 'Tempo',
    measure: 'tempoVariation',
    name: 'tempo evenness',
    unit: '%',
    sign: '±',
    caption:
      'Your tempo from beat to beat, against the song at your tempo %. Thin: each loop. Thick: the middle.',
  },
  pedal: {
    label: 'Pedal',
    measure: 'pedalChanges',
    name: 'pedal changes a loop',
    unit: '',
    sign: '',
    caption: 'Each row is a loop; green is pedal down, a white dot is where it came up.',
  },
  loudness: {
    label: 'Loudness',
    measure: 'loudnessSpread',
    name: 'loudness evenness',
    unit: '',
    sign: '±',
    caption: 'How hard each press was, 1 to 127.',
  },
  together: {
    label: 'Hands together',
    measure: 'togetherSpread',
    name: 'hands together',
    unit: 'ms',
    sign: '±',
    caption: 'Where the hands play together: how long after the right hand the left one lands.',
  },
  chords: {
    label: 'Chords',
    measure: 'chords',
    name: 'chord spread',
    unit: 'ms',
    sign: '',
    caption: 'Each row is one loop’s chord: how far apart its notes went down.',
  },
}
