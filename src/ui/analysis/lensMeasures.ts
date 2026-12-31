import type { Lens } from '@/core/analysis/Lens'
import type { MeasureId } from '@/core/analysis/MeasureId'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { LENS_INFO } from './LENS_INFO'
import { partLook } from './partLook'

/** A figure a lens follows. */
export interface LensMeasure {
  readonly key: MeasureId
  readonly name: string
  readonly colour: string
  /** An SVG stroke-dasharray. */
  readonly dash: string
}

/**
 * What a lens follows over time: one figure, but loudness hand by hand. A melody louder than its
 * accompaniment is not uneven.
 */
export function lensMeasures(
  lens: Lens,
  { loudness }: Pick<PassageReport, 'loudness'>,
): readonly LensMeasure[] {
  if (lens !== 'loudness') {
    const { measure, name } = LENS_INFO[lens]
    return [{ key: measure, name, colour: 'var(--secondary)', dash: 'none' }]
  }
  return loudness.parts.map((part) => {
    const { name, colour, dash } = partLook(part)
    // One part is all that was measured.
    const key =
      loudness.parts.length < 2 || part === null
        ? 'loudnessSpread'
        : part === 'right'
          ? 'loudnessRight'
          : 'loudnessLeft'
    return { key, name, colour, dash }
  })
}
