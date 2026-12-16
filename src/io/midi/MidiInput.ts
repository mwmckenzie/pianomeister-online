import { deviceKeys } from '@/core/input/deviceKeys'
import { type InputEvent, InputFilter } from '@/core/input/InputFilter'
import type { InputFilterSettings } from '@/core/input/InputFilterSettings'
import type { MidiMessage } from '@/core/input/MidiMessage'
import { MidiParser } from '@/core/input/MidiParser'

import type { MidiAccessLike, MidiPortLike } from './MidiAccessLike'

export interface MidiDevice {
  readonly key: string
  readonly name: string
}

interface Options {
  readonly requestAccess: () => Promise<MidiAccessLike>
  /** The clock of the messages' timestamps, for releases the app makes itself. */
  readonly now: () => number
  readonly onEvent: (event: InputEvent) => void
  /** Every message read from the device and what the settings made of it (the test panel). */
  readonly onMessage?: (message: MidiMessage, events: readonly InputEvent[]) => void
  /** The list of devices or the picked device's connection changed. */
  readonly onChange: () => void
}

/**
 * The player's MIDI keyboard (milestone 17): the devices plugged in, the one picked, and its
 * messages as input events. The picked device is followed by its key, so it's read again as soon
 * as it's plugged back in; unplugged, everything it held is released.
 */
export class MidiInput {
  private access: MidiAccessLike | null = null
  private asking: Promise<void> | null = null
  private ports: readonly (MidiDevice & { readonly port: MidiPortLike })[] = []
  private picked: string | null = null
  private open: MidiPortLike | null = null
  private parser = new MidiParser()
  private readonly filter = new InputFilter()

  constructor(private readonly options: Options) {}

  /** The devices plugged in now; empty until start(). */
  get devices(): readonly MidiDevice[] {
    return this.ports.map(({ key, name }) => ({ key, name }))
  }

  get started(): boolean {
    return this.access !== null
  }

  /** The picked device is plugged in and being read. */
  get connected(): boolean {
    return this.open !== null
  }

  /** Asks for access (once) and lists the devices. Rejects if the player or browser refuses. */
  start(): Promise<void> {
    if (this.access !== null) return Promise.resolve()
    this.asking ??= this.options
      .requestAccess()
      .then((access) => {
        this.access = access
        access.onstatechange = () => this.refresh()
        this.refresh()
      })
      .finally(() => (this.asking = null))
    return this.asking
  }

  /** Reads this device from now on, whenever it's plugged in; null reads none. */
  pick(key: string | null): void {
    this.picked = key
    this.refresh()
  }

  setSettings(settings: InputFilterSettings): void {
    this.filter.setSettings(settings)
  }

  dispose(): void {
    this.pick(null)
    if (this.access !== null) this.access.onstatechange = null
  }

  /** Opening a port is a state change too, so this only acts on what differs. */
  private refresh(): void {
    const before = `${this.ports.map((p) => p.key).join('\n')}|${this.connected}`
    const inputs = [...(this.access?.inputs.values() ?? [])].filter((p) => p.state === 'connected')
    const keys = deviceKeys(inputs)
    this.ports = inputs.map((port, i) => ({
      port,
      key: keys[i] as string,
      name: port.name?.trim() || 'MIDI keyboard',
    }))
    const next = this.ports.find((p) => p.key === this.picked)?.port ?? null
    if (next !== this.open) this.read(next)
    const after = `${this.ports.map((p) => p.key).join('\n')}|${this.connected}`
    if (after !== before) this.options.onChange()
  }

  private read(port: MidiPortLike | null): void {
    const old = this.open
    this.open = port
    if (old !== null) {
      old.onmidimessage = null
      // Closing a port that's gone can fail; there's nothing to do about it.
      if (old.state === 'connected') void old.close().catch(() => undefined)
      this.emit(this.filter.releaseAll(this.options.now()))
    }
    if (port === null) return
    this.parser = new MidiParser()
    // Setting the handler opens the port.
    port.onmidimessage = ({ data, timeStamp }) => {
      if (data === null) return
      for (const message of this.parser.parse(data)) {
        const events = this.filter.handle(message, timeStamp)
        this.options.onMessage?.(message, events)
        this.emit(events)
      }
    }
  }

  private emit(events: readonly InputEvent[]): void {
    for (const event of events) this.options.onEvent(event)
  }
}
