import type { ReleaseCounts } from './ReleaseCounts'

/**
 * The measures of many loops together, a session's or a period's (milestone 18): of each measure the
 * middle loop's, so one bad time through doesn't move it. Null: too few loops could be measured.
 */
export interface GroupFigures {
  readonly loops: number
  /** The middle loop's. */
  readonly tempoPercent: number
  readonly attack: number | null
  readonly attackSpread: number | null
  readonly release: number | null
  readonly releaseSpread: number | null
  readonly releases: ReleaseCounts
  readonly tempoAverage: number | null
  readonly tempoVariation: number | null
  readonly tempoDrift: number | null
  readonly loudness: number | null
  readonly loudnessSpread: number | null
  /** Of each hand alone. */
  readonly loudnessRight: number | null
  readonly loudnessLeft: number | null
  /** How far the middle half of the notes is from the song's shape, where the file has one. */
  readonly shapeSpread: number | null
  readonly together: number | null
  readonly togetherSpread: number | null
  readonly chords: number | null
  readonly pedalChanges: number | null
  readonly pedalUpMs: number | null
  readonly pedalAgainstSong: number | null
  readonly pedalSounding: number | null
}
