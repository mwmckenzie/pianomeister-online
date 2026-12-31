import { PEDAL_DOWN } from '../input/InputPedal'
import { TAKE_UNITS_PER_MS, type TakeInput } from '../play/TakeInput'
import type { LoopPedal } from './LoopPedal'

/**
 * The pedal from `from` to `to`, times as in the take's input. `songSec` says where the song was at
 * one of them.
 */
export function pedalDuring(
  input: TakeInput,
  from: number,
  to: number,
  songSec: (at: number) => number,
): LoopPedal {
  const down: { readonly from: number; readonly to: number }[] = []
  let since: number | null = null
  for (const { value, at } of input.pedals) {
    if (value >= PEDAL_DOWN) since ??= at
    else if (since !== null) {
      down.push({ from: since, to: at })
      since = null
    }
  }
  // Still down at the end.
  if (since !== null) down.push({ from: since, to: Infinity })

  const ups: number[] = []
  const upMs: (number | null)[] = []
  let held = 0
  down.forEach((span, i) => {
    held += Math.max(0, Math.min(span.to, to) - Math.max(span.from, from))
    if (span.to < from || span.to >= to) return
    ups.push(songSec(span.to))
    const next = down[i + 1]
    upMs.push(next === undefined ? null : (next.from - span.to) / TAKE_UNITS_PER_MS)
  })

  // A note let go under the pedal sounds until that comes up, or its key is pressed again.
  let sounding = 0
  input.notes.forEach((note, i) => {
    const { off } = note
    if (off === null || off >= to) return
    const span = down.find((d) => d.from <= off && off < d.to)
    if (span === undefined || span.to <= from) return
    let again = Infinity
    for (let j = i + 1; j < input.notes.length; j++) {
      const later = input.notes[j] as (typeof input.notes)[number]
      if (later.on >= Math.min(span.to, to)) break
      if (later.midi === note.midi && later.on >= off) {
        again = later.on
        break
      }
    }
    sounding += Math.max(0, Math.min(span.to, again, to) - Math.max(off, from))
  })
  const length = Math.max(1, to - from)
  return { ups, upMs, downShare: held / length, sounding: sounding / length }
}
