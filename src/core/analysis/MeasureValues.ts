import type { MeasureId } from './MeasureId'

/** Each measure's value; null where there was nothing to measure it by. */
export type MeasureValues = Readonly<Record<MeasureId, number | null>>
