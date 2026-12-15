// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { MidiParser } from './MidiParser'

const parse = (...packets: number[][]) => {
  const parser = new MidiParser()
  return packets.flatMap((p) => parser.parse(p))
}

describe('MidiParser', () => {
  it('reads note on, note off and the sustain pedal with their channel', () => {
    expect(parse([0x90, 60, 80], [0x81, 60, 64], [0xb0, 64, 127])).toEqual([
      { kind: 'noteOn', channel: 1, midi: 60, velocity: 80 },
      { kind: 'noteOff', channel: 2, midi: 60 },
      { kind: 'pedal', channel: 1, value: 127 },
    ])
  })

  it('takes a note-on with velocity 0 as a note-off', () => {
    expect(parse([0x90, 60, 0])).toEqual([{ kind: 'noteOff', channel: 1, midi: 60 }])
  })

  it('keeps running status, within a packet and across packets', () => {
    expect(parse([0x90, 60, 80, 64, 70], [60, 0]).map((m) => m.kind)).toEqual([
      'noteOn',
      'noteOn',
      'noteOff',
    ])
  })

  it('skips clock bytes inside a message, sysex, and other controllers', () => {
    expect(parse([0x90, 0xf8, 60, 0xfe, 80])).toHaveLength(1)
    expect(parse([0xf0, 60, 80, 0xf7], [0x90, 62, 50])).toEqual([
      { kind: 'noteOn', channel: 1, midi: 62, velocity: 50 },
    ])
    expect(parse([0xb0, 1, 99], [0xc0, 5], [0xe0, 0, 64])).toEqual([])
  })

  it('drops data bytes with no status, and ends running status at a system message', () => {
    expect(parse([60, 80])).toEqual([])
    expect(parse([0x90, 60, 80], [0xf6], [60, 0])).toHaveLength(1)
  })
})
