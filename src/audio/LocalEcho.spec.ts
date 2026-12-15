// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { EventBus } from '@/core/events/EventBus'
import type { TransportEvents } from '@/core/transport/TransportEvents'

import { LocalEcho } from './LocalEcho'

function setup() {
  const bus = new EventBus<TransportEvents>()
  const log: string[] = []
  const echo = new LocalEcho(bus, (midi, velocity) => {
    log.push(`start ${midi} ${velocity}`)
    return () => log.push(`stop ${midi}`)
  })
  const note = (midi: number, velocity = 70) => ({ midi, velocity, atMs: 0 })
  return { bus, echo, log, note }
}

describe('LocalEcho', () => {
  it('is silent until turned on', () => {
    const { bus, echo, log, note } = setup()
    bus.emit('inputNoteOn', note(60))
    bus.emit('inputNoteOff', note(60, 0))
    expect(log).toEqual([])
    echo.setOn(true)
    bus.emit('inputNoteOn', note(60, 99))
    expect(log).toEqual(['start 60 99'])
  })

  it("plays on through the song's seeks and stops, which silence only the song", () => {
    const { bus, echo, log, note } = setup()
    echo.setOn(true)
    bus.emit('inputNoteOn', note(60))
    bus.emit('allNotesOff', undefined)
    bus.emit('timelineChange', { reason: 'seek' })
    expect(log).toEqual(['start 60 70'])
    bus.emit('inputNoteOff', note(60, 0))
    expect(log).toEqual(['start 60 70', 'stop 60'])
  })

  it('stops what sounds when turned off, and knows the pedal when turned on again', () => {
    const { bus, echo, log, note } = setup()
    echo.setOn(true)
    bus.emit('inputNoteOn', note(60))
    echo.setOn(false)
    expect(log).toEqual(['start 60 70', 'stop 60'])
    bus.emit('inputPedal', { value: 127, atMs: 0 })
    echo.setOn(true)
    bus.emit('inputNoteOn', note(62))
    bus.emit('inputNoteOff', note(62, 0))
    expect(log).toEqual(['start 60 70', 'stop 60', 'start 62 70'])
  })
})
