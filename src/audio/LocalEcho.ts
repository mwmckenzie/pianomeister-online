import type { EventBus } from '@/core/events/EventBus'
import { EchoVoices } from '@/core/input/EchoVoices'
import type { TransportEvents } from '@/core/transport/TransportEvents'

/**
 * Local echo (milestone 17): what the player plays on a MIDI keyboard, through the app's piano,
 * with their own pedal. Off for keyboards that make their own sound.
 */
export class LocalEcho {
  private on = false
  private readonly voices: EchoVoices

  constructor(
    bus: EventBus<TransportEvents>,
    /** Starts a note now; returns what stops it. */
    start: (midi: number, velocity: number) => () => void,
  ) {
    this.voices = new EchoVoices(start)
    bus.on('inputNoteOn', (note) => {
      if (this.on) this.voices.noteOn(note)
    })
    bus.on('inputNoteOff', (note) => this.voices.noteOff(note))
    bus.on('inputPedal', (pedal) => this.voices.pedal(pedal))
  }

  setOn(on: boolean): void {
    this.on = on
    if (!on) this.voices.stopAll()
  }
}
