import type { QualityLevel } from '../settings/QualityLevel'
import type { SettingKey } from '../settings/SettingKey'

/** What is played while a cell is measured. `idle` is the player paused. */
export type BenchSegment =
  'dense' | 'normal' | 'light' | 'loop' | 'crossfade' | 'pauseResume' | 'idle'

export type BenchSuite = 'smoke' | 'standard' | 'full'

/** One thing to measure: a look at a quality level over a piece of music. */
export interface BenchCell {
  readonly look: string
  readonly quality: QualityLevel
  readonly segment: BenchSegment
  /** A feature probe's name ("no bloom", "fill smoke"), or null. */
  readonly probe: string | null
  /** Settings on top of the look and level. */
  readonly overrides: Readonly<Partial<Record<SettingKey, unknown>>>
  readonly round: number
}
