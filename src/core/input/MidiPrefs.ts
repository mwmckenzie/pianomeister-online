/** What this device remembers about the player's MIDI keyboard, beside the settings. */
export interface MidiPrefs {
  /** The picked device (its key and the name to show while it's unplugged). */
  readonly picked: { readonly key: string; readonly name: string } | null
  /** Devices whose player has said whether they make their own sound. */
  readonly answered: readonly string[]
}

export const NO_MIDI_PREFS: MidiPrefs = { picked: null, answered: [] }

/** Stored JSON as preferences; anything malformed is as if never stored. */
export function readMidiPrefs(raw: unknown): MidiPrefs {
  if (typeof raw !== 'object' || raw === null) return NO_MIDI_PREFS
  const { picked, answered } = raw as Record<string, unknown>
  const device = picked as { key?: unknown; name?: unknown } | null | undefined
  return {
    picked:
      typeof device?.key === 'string' && typeof device.name === 'string'
        ? { key: device.key, name: device.name }
        : null,
    answered: Array.isArray(answered) ? answered.filter((k) => typeof k === 'string') : [],
  }
}
