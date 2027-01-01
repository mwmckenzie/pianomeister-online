import type { AppliedFilter } from './AppliedFilter'
import type { BarFigures } from './BarFigures'
import type { ComparedSession } from './ComparedSession'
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
import type { SpreadCause } from './SpreadCause'
import type { TempoGroup } from './TempoGroup'

/**
 * Everything the passage page shows, worked out in the analysis worker: the page only draws it.
 * Places are in beats from the passage's start.
 *
 * The chart is of the primary session at the chosen tempo, with the comparison at the same tempo
 * beside it. The views below are of the primary session and the time range (milestone 19).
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
  /** All of them, oldest first. */
  readonly sessions: readonly ReportSession[]
  readonly filter: AppliedFilter

  readonly primary: TempoGroup & {
    /** What most of its attack spread comes from, where that can be said. */
    readonly cause: SpreadCause | null
  }
  /** The comparison, all its sessions as one. */
  readonly before: TempoGroup
  /** The comparison's loops beyond REPORT.dotLoops, which aren't drawn. */
  readonly notDrawn: number
  /** The primary session's: of all that was practised, then hand by hand practising both. */
  readonly barFigures: readonly BarFigures[]
  readonly noteFigures: readonly NoteFigures[]
  readonly presses: PressColumns
  /** The tempo from beat to beat: each loop drawn, and the middle one of either side. */
  readonly tempo: {
    readonly loops: readonly {
      readonly x: readonly number[]
      readonly percent: readonly number[]
      readonly primary: boolean
    }[]
    readonly middle: { readonly x: readonly number[]; readonly percent: readonly number[] }
    readonly before: { readonly x: readonly number[]; readonly percent: readonly number[] }
  }
  /** How loud each bar was, hand by hand where the hands are known. */
  readonly loudness: LoudnessBars
  /** Where the hands play together: how long after the right hand the left one landed. */
  readonly together: {
    readonly x: readonly number[]
    readonly ms: readonly number[]
    readonly primary: readonly boolean[]
  }
  /** The pedal in each loop drawn: where it was down, and where it came up. The primary's first. */
  readonly pedal: readonly {
    readonly down: readonly (readonly [number, number])[]
    readonly ups: readonly number[]
    readonly primary: boolean
  }[]
  /**
   * The chord played whole most often in all the passage's practice: its notes from low to high, and
   * each loop's drawn, the primary's first.
   */
  readonly chord: {
    readonly x: number
    readonly midi: readonly number[]
    readonly rows: readonly { readonly ms: readonly number[]; readonly primary: boolean }[]
  } | null
  /** The file has pedal marks to compare with. */
  readonly pedalMarks: boolean
  /** The file has a loudness shape to compare with. */
  readonly loudnessShape: boolean

  /** Measured times through in the time range and the primary session, every tempo, oldest first. */
  readonly loops: readonly ReportLoop[]
  /**
   * At the chosen tempo, of all the practice up to the primary session: that session, the one
   * before it, and the earlier one with the smallest attack spread.
   */
  readonly compare: {
    readonly primary: ComparedSession | null
    readonly before: ComparedSession | null
    readonly best: ComparedSession | null
  }
  /** At the chosen tempo, each session of the time range with enough loops, then the primary. */
  readonly overSessions: readonly ComparedSession[]
  /** The comparison against the primary session, with enough loops in both. */
  readonly periods: { readonly before: PeriodSide; readonly after: PeriodSide } | null
  /** The tempo it holds at, in the time range and the primary session. */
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
  /** The tempo it held at in that time, week by week over three weeks each. */
  readonly holdsOverTime: readonly { readonly at: number; readonly tempoPercent: number }[]
  /** In how many different weeks of it it was practised. */
  readonly weeks: number
}
