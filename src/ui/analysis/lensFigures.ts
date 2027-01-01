import type { Lens } from '@/core/analysis/Lens'
import type { MeasureValues } from '@/core/analysis/MeasureValues'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { LENS_INFO } from './LENS_INFO'
import { lensMeasures } from './lensMeasures'
import { measureText } from './measureText'
import { timingLabel } from './timingLabel'

/** A figure above the chart: "±35 ms", and the words beside it. */
export interface LensFigure {
  readonly value: string
  readonly name: string
}

/** A lens's figures for one side: none where there's too little to go by. Loudness has one a hand. */
export function lensFigures(
  lens: Lens,
  values: MeasureValues,
  report: Pick<PassageReport, 'loudness' | 'phrases'>,
): readonly LensFigure[] {
  const { unit, sign } = LENS_INFO[lens]
  return lensMeasures(lens, report).flatMap(({ key, name }): LensFigure[] => {
    const value = values[key]
    if (value === null) return []
    if (lens === 'release') {
      const text = timingLabel(value, { early: 'early', late: 'held over' })
      const [size, word] = text.split(/(?<= ms) /)
      return [
        text === 'on time'
          ? { value: 'in time', name: '' }
          : { value: size ?? '', name: word ?? '' },
      ]
    }
    const beside =
      lens === 'loudness'
        ? name
        : lens === 'pedal'
          ? `changes a ${report.phrases ? 'phrase' : 'time through'}`
          : ''
    return [{ value: measureText(value, unit, sign), name: beside }]
  })
}
