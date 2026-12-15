import type { TakeInput } from './TakeInput'

/** The first byte of a packed take. */
export const TAKE_PACK_VERSION = 1

/**
 * A take's raw input as bytes, without loss (milestone 17): per note the time since the last
 * press, the pitch, the velocity and how long it was held; per pedal change the time since the
 * last one and the value. Times are varints (7 bits a byte), so usual ones take two bytes.
 *
 *   version, count, (Δon, midi, velocity, held + 1 or 0 when never released)…, count, (Δat, value)…
 */
export function packTakeInput(input: TakeInput): Uint8Array {
  const out: number[] = [TAKE_PACK_VERSION]
  const varint = (value: number): void => {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`A take's times must be whole and in order, got ${value}`)
    }
    let rest = value
    while (rest >= 0x80) {
      out.push((rest % 0x80) | 0x80)
      rest = Math.floor(rest / 0x80)
    }
    out.push(rest)
  }
  const byte = (value: number): void => {
    if (!Number.isInteger(value) || value < 0 || value > 127) {
      throw new RangeError(`Not a MIDI value: ${value}`)
    }
    out.push(value)
  }
  varint(input.notes.length)
  let last = 0
  for (const note of input.notes) {
    varint(note.on - last)
    byte(note.midi)
    byte(note.velocity)
    varint(note.off === null ? 0 : note.off - note.on + 1)
    last = note.on
  }
  // Changes only: a value that repeats says nothing.
  const changes = input.pedals.filter((p, i) => p.value !== (input.pedals[i - 1]?.value ?? -1))
  varint(changes.length)
  last = 0
  for (const pedal of changes) {
    varint(pedal.at - last)
    byte(pedal.value)
    last = pedal.at
  }
  return Uint8Array.from(out)
}
