// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

import { MidiInput } from './MidiInput'
import { FakeMidiAccess } from './testing/FakeMidiAccess'

function setup() {
  const access = new FakeMidiAccess()
  const events: string[] = []
  const onChange = vi.fn<() => void>()
  const requestAccess = vi.fn<() => Promise<FakeMidiAccess>>(() => Promise.resolve(access))
  const input = new MidiInput({
    requestAccess,
    now: () => 999,
    onEvent: (e) =>
      events.push(
        e.type === 'pedal'
          ? `pedal ${e.pedal.value} @${e.pedal.atMs}`
          : `${e.type} ${e.note.midi} @${e.note.atMs}`,
      ),
    onChange,
  })
  return { access, events, input, onChange, requestAccess }
}

describe('MidiInput', () => {
  it('asks for access only when started, and once', async () => {
    const { input, requestAccess } = setup()
    input.pick('Kawai|NV10S')
    expect(requestAccess).not.toHaveBeenCalled()
    await Promise.all([input.start(), input.start()])
    await input.start()
    expect(requestAccess).toHaveBeenCalledTimes(1)
  })

  it('can ask again after a refusal', async () => {
    const { access, input, requestAccess } = setup()
    requestAccess.mockRejectedValueOnce(new Error('denied'))
    await expect(input.start()).rejects.toThrow('denied')
    access.plug('NV10S')
    await input.start()
    expect(input.devices).toEqual([{ key: 'Kawai|NV10S', name: 'NV10S' }])
  })

  it('reads only the picked device, with the messages’ own timestamps', async () => {
    const { access, events, input } = setup()
    const kawai = access.plug('NV10S')
    const other = access.plug('Other')
    await input.start()
    kawai.send([0x90, 60, 80], 1)
    input.pick('Kawai|NV10S')
    kawai.send([0x90, 60, 80], 12.3)
    other.send([0x90, 62, 80], 13)
    kawai.send([0x80, 60, 0], 14)
    expect(events).toEqual(['noteOn 60 @12.3', 'noteOff 60 @14'])
  })

  it('releases what was held on unplug, and reads the device again when it is back', async () => {
    const { access, events, input, onChange } = setup()
    const port = access.plug('NV10S')
    await input.start()
    input.pick('Kawai|NV10S')
    port.send([0x90, 60, 80], 1)
    port.send([0xb0, 64, 127], 2)
    onChange.mockClear()
    access.unplug(port)
    expect(events.slice(2)).toEqual(['noteOff 60 @999', 'pedal 0 @999'])
    expect(input.connected).toBe(false)
    expect(onChange).toHaveBeenCalledTimes(1)
    access.plug('NV10S').send([0x90, 64, 70], 3)
    expect(input.connected).toBe(true)
    expect(events[events.length - 1]).toBe('noteOn 64 @3')
  })

  it('tells nobody when a state change changes nothing (opening the port is one)', async () => {
    const { access, input, onChange } = setup()
    access.plug('NV10S')
    await input.start()
    input.pick('Kawai|NV10S')
    onChange.mockClear()
    access.onstatechange?.()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('stops reading and closes the port when another device or none is picked', async () => {
    const { access, events, input } = setup()
    const port = access.plug('NV10S')
    await input.start()
    input.pick('Kawai|NV10S')
    input.pick(null)
    port.send([0x90, 60, 80])
    expect(port.closed).toBe(1)
    expect(events).toEqual([])
  })
})
