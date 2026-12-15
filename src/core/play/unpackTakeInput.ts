import { TAKE_PACK_VERSION } from './packTakeInput'
import type { TakeInput, TakeNote, TakePedal } from './TakeInput'

/** Reads what packTakeInput wrote; throws on a newer version, or on bytes cut short or left over. */
export function unpackTakeInput(bytes: Uint8Array): TakeInput {
  let at = 0
  const byte = (): number => {
    const value = bytes[at++]
    if (value === undefined) throw new Error('The take is cut short')
    return value
  }
  const varint = (): number => {
    let value = 0
    let scale = 1
    for (;;) {
      const b = byte()
      value += (b & 0x7f) * scale
      if (b < 0x80) return value
      scale *= 0x80
    }
  }
  const version = byte()
  if (version !== TAKE_PACK_VERSION) throw new Error(`Unknown take version ${version}`)
  const notes: TakeNote[] = []
  let time = 0
  for (let left = varint(); left > 0; left--) {
    time += varint()
    const midi = byte()
    const velocity = byte()
    const held = varint()
    notes.push({ midi, velocity, on: time, off: held === 0 ? null : time + held - 1 })
  }
  const pedals: TakePedal[] = []
  time = 0
  for (let left = varint(); left > 0; left--) {
    time += varint()
    pedals.push({ at: time, value: byte() })
  }
  if (at !== bytes.length) throw new Error('The take has bytes left over')
  return { notes, pedals }
}
