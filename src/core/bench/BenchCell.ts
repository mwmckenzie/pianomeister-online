import type { QualityLevel } from '../settings/QualityLevel'
import type { SettingKey } from '../settings/SettingKey'

/** What is played while a cell is measured. `idle` is the player paused. */
export type BenchSegment =
  'dense' | 'normal' | 'light' | 'loop' | 'crossfade' | 'pauseResume' | 'idle'

/** `clock`: the audio clock under load (milestone 11 Phase 4, step 1). */
export type BenchSuite = 'smoke' | 'standard' | 'full' | 'clock'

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
  /** Seconds measured, where not the segment's own (SEGMENT_SEC). */
  readonly seconds?: number
  /**
   * The clock suite's halves (milestone 11 Phase 4): false, the app muted as in every other
   * suite (a silent stream); true, playing at the device's volume. Absent elsewhere: muted.
   */
  readonly audible?: boolean
}
