import { type InputNote } from './InputNote'
import { type InputPedal, PEDAL_DOWN } from './InputPedal'

/**
 * The player's own notes, as sounding voices: a release under the player's pedal rings on until
 * the pedal comes up, and a key struck again cuts its earlier sound. Only these notes follow this
 * pedal; the song's keep their own.
 */
export class EchoVoices {
  private readonly voices = new Map<number, { readonly stop: () => void; down: boolean }>()
  private pedalDown = false

  /** `start` makes the sound and returns what stops it. */
  constructor(private readonly start: (midi: number, velocity: number) => () => void) {}

  noteOn(note: InputNote): void {
    this.voices.get(note.midi)?.stop()
    this.voices.set(note.midi, { stop: this.start(note.midi, note.velocity), down: true })
  }

  noteOff(note: InputNote): void {
    const voice = this.voices.get(note.midi)
    if (voice === undefined) return
    voice.down = false
    if (!this.pedalDown) this.end(note.midi)
  }

  pedal(pedal: InputPedal): void {
    this.pedalDown = pedal.value >= PEDAL_DOWN
    if (this.pedalDown) return
    for (const [midi, voice] of this.voices) if (!voice.down) this.end(midi)
  }

  /** Local echo turned off: nothing rings on. The pedal is still followed. */
  stopAll(): void {
    for (const midi of this.voices.keys()) this.end(midi)
  }

  private end(midi: number): void {
    this.voices.get(midi)?.stop()
    this.voices.delete(midi)
  }
}
