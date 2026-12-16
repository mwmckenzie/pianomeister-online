import type { MidiAccessLike } from './MidiAccessLike'

/** Whether this browser has Web MIDI at all (Safari doesn't, nor any browser on iOS). */
export function webMidiSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function'
}

/** Asks for MIDI devices; the browser may ask the player. Never with sysex. */
export async function requestWebMidi(): Promise<MidiAccessLike> {
  return (await navigator.requestMIDIAccess({ sysex: false })) as unknown as MidiAccessLike
}

/** Whether asking again shows no prompt: the player allowed it before. */
export async function webMidiAllowed(): Promise<boolean> {
  try {
    const status = await navigator.permissions.query({ name: 'midi' as PermissionName })
    return status.state === 'granted'
  } catch {
    // The browser can't say: wait for the player to open the MIDI tab.
    return false
  }
}
