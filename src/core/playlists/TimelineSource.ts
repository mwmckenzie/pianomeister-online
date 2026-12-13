import type { HandCages } from '../cages/HandCages'
import type { HandNote } from '../hands/HandNote'
import type { Song } from '../song/Song'
import type { BarMap } from '../timing/BarMap'
import type { TempoMap } from '../timing/TempoMap'

/** A prepared song a playlist timeline is built from (its hand-assigned, pedalled notes). */
export interface TimelineSource {
  readonly song: Pick<Song, 'ppq' | 'tempoEvents' | 'timeSignatureEvents' | 'pedalIntervals'>
  readonly tempoMap: TempoMap
  /**
   * The bar map the player uses for the song (its meter override, or its first-bar offset):
   * the timeline's bar lines follow it. Without one, the file's own meter from tick 0.
   */
  readonly barMap?: Pick<BarMap, 'meterSegments'>
  readonly notes: readonly HandNote[]
  /** The song's own hand cages (milestone 10), placed on the timeline with its notes. */
  readonly handCages?: HandCages
}
