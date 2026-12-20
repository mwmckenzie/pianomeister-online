import type { SongKey } from '../play/SongKey'
import type { BarMap } from '../timing/BarMap'
import type { TempoMap } from '../timing/TempoMap'

/** A written note as the measures need it. Times are song seconds at 100% tempo. */
export interface AnalysisNote extends SongKey {
  readonly endSec: number
  readonly bar: number
  /** From 1, with its fraction: 2.5 is half way through the second. */
  readonly beat: number
  /** On one of the bar's beats, where tempo is measured. */
  readonly onBeat: boolean
  readonly velocity: number
}

/** A song as the analysis needs it: with the hands and bars as they are now. */
export interface AnalysisSong {
  /** In order of time. Analyses address them by index. */
  readonly notes: readonly AnalysisNote[]
  readonly barMap: BarMap
  readonly tempoMap: TempoMap
  /** Where the file's own pedal comes up, in song seconds; empty without pedal marks. */
  readonly pedalUps: readonly number[]
}
