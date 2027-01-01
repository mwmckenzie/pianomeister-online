/**
 * What the phone's practice tools show (milestone 13, decision 3): the desktop right column's
 * states, as text for the drawer's rows.
 */
export interface ToolsState {
  readonly overviewOpen: boolean
  /** A time through is listened back to: none of what belongs to the song itself. */
  readonly listeningBack: boolean
  readonly loopOn: boolean
  /** "bars 17–32", "bar 5" or "off". */
  readonly loopValue: string
  readonly tempoPercent: number
  readonly preRollOn: boolean
  /** "2 beats" or "off". */
  readonly preRollValue: string
  readonly metronomeOn: boolean
  /** "on", "pre-roll" or "off". */
  readonly metronomeValue: string
  readonly canSave: boolean
  readonly playbackOpen: boolean
}
