import type { MidiMessage } from './MidiMessage'

const SUSTAIN = 64

/** Data bytes after each channel status (its high nibble). */
const DATA_BYTES: Readonly<Record<number, 1 | 2>> = {
  0x80: 2,
  0x90: 2,
  0xa0: 2,
  0xb0: 2,
  0xc0: 1,
  0xd0: 1,
  0xe0: 2,
}

/**
 * MIDI bytes → the messages the app reads. Browsers should send whole messages, but running
 * status (a status byte left out because it repeats) is accepted too, across packets. A note-on
 * with velocity 0 is a note-off. Everything else is skipped, sysex and clock bytes included.
 */
export class MidiParser {
  private status = 0
  private inSysex = false
  private data: number[] = []

  parse(bytes: Iterable<number>): MidiMessage[] {
    const out: MidiMessage[] = []
    for (const byte of bytes) {
      // Real-time bytes (clock, active sensing) may sit inside any message: they change nothing.
      if (byte >= 0xf8) continue
      if (byte >= 0x80) {
        this.inSysex = byte === 0xf0
        // System messages end running status.
        this.status = byte < 0xf0 ? byte : 0
        this.data = []
        continue
      }
      if (this.inSysex || this.status === 0) continue
      this.data.push(byte)
      if (this.data.length < (DATA_BYTES[this.status & 0xf0] ?? 2)) continue
      const message = this.message(this.data)
      this.data = []
      if (message !== null) out.push(message)
    }
    return out
  }

  private message([first = 0, second = 0]: readonly number[]): MidiMessage | null {
    const channel = (this.status & 0x0f) + 1
    switch (this.status & 0xf0) {
      case 0x80:
        return { kind: 'noteOff', channel, midi: first }
      case 0x90:
        return second === 0
          ? { kind: 'noteOff', channel, midi: first }
          : { kind: 'noteOn', channel, midi: first, velocity: second }
      case 0xb0:
        return first === SUSTAIN ? { kind: 'pedal', channel, value: second } : null
      default:
        return null
    }
  }
}
