/** What a calibration measured, and for which keyboard. */
export interface MidiCalibration {
  /** The keyboard's key; another one needs a calibration of its own (milestone 18). */
  readonly key: string
  readonly offsetMs: number
  readonly spreadMs: number
  /** Epoch ms; 0 for one from before milestone 18. */
  readonly at: number
}

/** What this device remembers about the player's MIDI keyboard, beside the settings. */
export interface MidiPrefs {
  /** The picked device (its key and the name to show while it's unplugged). */
  readonly picked: { readonly key: string; readonly name: string } | null
  /** Devices whose player has said whether they make their own sound. */
  readonly answered: readonly string[]
  /** What the last calibration measured, beside the input offset (which the player may change). */
  readonly calibrated: MidiCalibration | null
}

export const NO_MIDI_PREFS: MidiPrefs = { picked: null, answered: [], calibrated: null }

/** Stored JSON as preferences; anything malformed is as if never stored. */
export function readMidiPrefs(raw: unknown): MidiPrefs {
  if (typeof raw !== 'object' || raw === null) return NO_MIDI_PREFS
  const { picked, answered, calibrated } = raw as Record<string, unknown>
  const last = calibrated as Partial<Record<keyof MidiCalibration, unknown>> | null | undefined
  const device = picked as { key?: unknown; name?: unknown } | null | undefined
  const keyboard =
    typeof device?.key === 'string' && typeof device.name === 'string'
      ? { key: device.key, name: device.name }
      : null
  // Milestone 17 didn't say which keyboard it was: the one picked.
  const key = typeof last?.key === 'string' ? last.key : keyboard?.key
  return {
    picked: keyboard,
    answered: Array.isArray(answered) ? answered.filter((k) => typeof k === 'string') : [],
    calibrated:
      key !== undefined && typeof last?.offsetMs === 'number' && typeof last.spreadMs === 'number'
        ? {
            key,
            offsetMs: last.offsetMs,
            spreadMs: last.spreadMs,
            at: typeof last.at === 'number' ? last.at : 0,
          }
        : null,
  }
}
