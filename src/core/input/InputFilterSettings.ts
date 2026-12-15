/** The device-wide input settings (Settings → MIDI). */
export interface InputFilterSettings {
  readonly octaveShift: number
  /** Presses softer than this are ignored (ghost notes). */
  readonly minVelocity: number
  /** 1–16, or null for every channel. */
  readonly channel: number | null
}
