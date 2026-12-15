import type { InputFilterSettings } from './InputFilterSettings'
import type { InputNote } from './InputNote'
import type { InputPedal } from './InputPedal'
import type { MidiMessage } from './MidiMessage'

export type InputEvent =
  | { readonly type: 'noteOn'; readonly note: InputNote }
  | { readonly type: 'noteOff'; readonly note: InputNote }
  | { readonly type: 'pedal'; readonly pedal: InputPedal }

/**
 * Applies the input settings (channel, octave shift, softest press). It remembers what each key
 * was sent as, so a release always matches its press: a setting changed while a key is held
 * never leaves a note hanging, and an ignored press has no release.
 */
export class InputFilter {
  /** Channel and key as played → the pitch it was sent as. */
  private readonly held = new Map<string, number>()
  private pedal = 0
  private settings: InputFilterSettings = { octaveShift: 0, minVelocity: 0, channel: null }

  setSettings(settings: InputFilterSettings): void {
    this.settings = settings
  }

  handle(message: MidiMessage, atMs: number): InputEvent[] {
    if (message.kind === 'noteOff') return this.release(`${message.channel}:${message.midi}`, atMs)
    const { channel, minVelocity, octaveShift } = this.settings
    if (channel !== null && message.channel !== channel) return []
    if (message.kind === 'pedal') {
      // Pedals repeat their value: only changes are events.
      if (message.value === this.pedal) return []
      this.pedal = message.value
      return [{ type: 'pedal', pedal: { value: message.value, atMs } }]
    }
    if (message.velocity < minVelocity) return []
    const midi = message.midi + 12 * octaveShift
    if (midi < 0 || midi > 127) return []
    const key = `${message.channel}:${message.midi}`
    // A second press without a release: the first one ends here.
    const out = this.release(key, atMs)
    this.held.set(key, midi)
    out.push({ type: 'noteOn', note: { midi, velocity: message.velocity, atMs } })
    return out
  }

  /** The device is gone: everything held is released, and the pedal comes up. */
  releaseAll(atMs: number): InputEvent[] {
    const out = [...this.held.keys()].flatMap((key) => this.release(key, atMs))
    if (this.pedal !== 0) {
      this.pedal = 0
      out.push({ type: 'pedal', pedal: { value: 0, atMs } })
    }
    return out
  }

  private release(key: string, atMs: number): InputEvent[] {
    const midi = this.held.get(key)
    if (midi === undefined) return []
    this.held.delete(key)
    // Two keys sent as one pitch (two channels): it ends with the last of them.
    if ([...this.held.values()].includes(midi)) return []
    return [{ type: 'noteOff', note: { midi, velocity: 0, atMs } }]
  }
}
