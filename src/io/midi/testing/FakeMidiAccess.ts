import type { MidiAccessLike, MidiPortLike } from '../MidiAccessLike'

class FakePort implements MidiPortLike {
  state: 'connected' | 'disconnected' = 'connected'
  onmidimessage: MidiPortLike['onmidimessage'] = null
  closed = 0

  constructor(
    readonly name: string | null,
    readonly manufacturer: string | null,
  ) {}

  close(): Promise<unknown> {
    this.closed++
    return Promise.resolve()
  }

  send(bytes: readonly number[], timeStamp = 0): void {
    this.onmidimessage?.({ data: Uint8Array.from(bytes), timeStamp })
  }
}

/** Web MIDI without a device: ports plugged in and out, and messages, by hand. */
export class FakeMidiAccess implements MidiAccessLike {
  onstatechange: (() => void) | null = null
  private readonly ports = new Set<FakePort>()
  readonly inputs = { values: () => this.ports.values() }

  plug(name: string, manufacturer = 'Kawai'): FakePort {
    const port = new FakePort(name, manufacturer)
    this.ports.add(port)
    this.onstatechange?.()
    return port
  }

  unplug(port: FakePort): void {
    port.state = 'disconnected'
    this.ports.delete(port)
    this.onstatechange?.()
  }
}
