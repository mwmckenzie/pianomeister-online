/**
 * What the phone's practice tools show (milestone 13, decision 3): the desktop right column's
 * states, as text for the drawer's rows.
 */
export interface ToolsState {
  readonly overviewOpen: boolean
  readonly loopOn: boolean
  /** "bars 17–32", "bar 5" or "off". */
  readonly loopValue: string
  /** You play (milestone 17), only with a MIDI keyboard picked: "right hand", "off"…; else null. */
  readonly youPlayValue: string | null
  readonly youPlayOn: boolean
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
