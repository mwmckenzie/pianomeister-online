import type { BarFigures } from './BarFigures'
import type { Lens } from './Lens'
import type { LoudnessBars } from './LoudnessBars'
import type { NoteFigures } from './NoteFigures'
import type { Passage } from './Passage'
import type { PeriodSide } from './PeriodSide'
import type { PressColumns } from './PressColumns'
import type { ReportBar } from './ReportBar'
import type { ReportLoop } from './ReportLoop'
import type { ReportNote } from './ReportNote'
import type { ReportSession } from './ReportSession'

/**
 * Everything the passage page shows, worked out in the analysis worker: the page only draws it.
 * Places are in beats from the passage's start.
 */
export interface PassageReport {
  readonly key: string
  readonly passage: Passage
  /** Practised without a loop: its times through are 4-bar phrases. */
  readonly phrases: boolean
  /** The bookmark the last take matched, for its name. */
  readonly bookmarkId: string | null
  readonly bars: readonly ReportBar[]
  readonly notes: readonly ReportNote[]
  readonly lenses: readonly Lens[]
  /** Times through: measured, below the minimum, and that couldn't be lined up. */
  readonly kept: number
  readonly below: number
  readonly unclear: number
  /** Oldest first. */
  readonly sessions: readonly ReportSession[]
  /** Measured times through, oldest first. */
  readonly loops: readonly ReportLoop[]
  /** Indexes into sessions of those with enough measured loops: the last, the one before, the best. */
  readonly compare: {
    readonly last: number | null
    readonly before: number | null
    /** The steadiest earlier one at the last one's tempo or faster. */
    readonly best: number | null
  }
  /** Of all that was practised, then hand by hand practising both. */
  readonly barFigures: readonly BarFigures[]
  readonly noteFigures: readonly NoteFigures[]
  readonly presses: PressColumns
  /** The tempo from beat to beat: each of the last loops, and the middle one. */
  readonly tempo: {
    readonly loops: readonly {
      readonly x: readonly number[]
      readonly percent: readonly number[]
    }[]
    readonly middle: { readonly x: readonly number[]; readonly percent: readonly number[] }
  }
  /** How loud each bar was, hand by hand where the hands are known. */
  readonly loudness: LoudnessBars
  /** Where the hands play together: how long after the right hand the left one landed. */
  readonly together: { readonly x: readonly number[]; readonly ms: readonly number[] }
  /** The last loops' pedal: where it was down, and where it came up. */
  readonly pedal: readonly {
    readonly down: readonly (readonly [number, number])[]
    readonly ups: readonly number[]
  }[]
  /** The chord played whole most often: its notes from low to high, and each loop's. */
  readonly chord: {
    readonly x: number
    readonly midi: readonly number[]
    readonly rows: readonly (readonly number[])[]
  } | null
  /** The file has pedal marks to compare with. */
  readonly pedalMarks: boolean
  /** The file has a loudness shape to compare with. */
  readonly loudnessShape: boolean
  /** The last 30 days against the 30 before, else the last session against the one before. */
  readonly periods: {
    readonly kind: 'month' | 'session'
    readonly before: PeriodSide
    readonly after: PeriodSide
  } | null
  /** The tempo it holds at, in the last 30 days of its practice. */
  readonly holds: {
    readonly limitMs: number
    readonly tempi: readonly {
      readonly tempoPercent: number
      readonly spreads: readonly number[]
      readonly middle: number
      readonly within: boolean
    }[]
    readonly at: number | null
  }
  /** The tempo it held at, week by week over three weeks each. */
  readonly holdsOverTime: readonly { readonly at: number; readonly tempoPercent: number }[]
  /** In how many different weeks it was practised. */
  readonly weeks: number
}
