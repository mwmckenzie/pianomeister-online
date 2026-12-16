/** The messages the app reads from a MIDI keyboard. `channel` is 1–16. */
export type MidiMessage =
  | {
      readonly kind: 'noteOn'
      readonly channel: number
      readonly midi: number
      readonly velocity: number
    }
  | { readonly kind: 'noteOff'; readonly channel: number; readonly midi: number }
  | { readonly kind: 'pedal'; readonly channel: number; readonly value: number }
