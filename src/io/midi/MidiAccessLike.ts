/** What the app uses of Web MIDI's MIDIInput; tests hand in their own. */
export interface MidiPortLike {
  readonly manufacturer: string | null
  readonly name: string | null
  readonly state: 'connected' | 'disconnected'
  onmidimessage: ((event: MidiMessageLike) => void) | null
  close(): Promise<unknown>
}

export interface MidiMessageLike {
  readonly data: Uint8Array | null
  /** Ms on the page's clock: when the message arrived at the computer, not when we read it. */
  readonly timeStamp: number
}

/** What the app uses of Web MIDI's MIDIAccess. */
export interface MidiAccessLike {
  readonly inputs: { values(): Iterable<MidiPortLike> }
  onstatechange: (() => void) | null
}
