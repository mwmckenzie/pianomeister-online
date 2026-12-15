// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { InputFilter } from './InputFilter'
import type { MidiMessage } from './MidiMessage'

const on = (midi: number, velocity = 80, channel = 1): MidiMessage => ({
  kind: 'noteOn',
  channel,
  midi,
  velocity,
})
const off = (midi: number, channel = 1): MidiMessage => ({ kind: 'noteOff', channel, midi })
const DEFAULTS = { octaveShift: 0, minVelocity: 8, channel: null }

function filter(settings = {}) {
  const f = new InputFilter()
  f.setSettings({ ...DEFAULTS, ...settings })
  return f
}
const brief = (events: ReturnType<InputFilter['handle']>) =>
  events.map((e) => (e.type === 'pedal' ? `pedal ${e.pedal.value}` : `${e.type} ${e.note.midi}`))

describe('InputFilter', () => {
  it('passes notes with their own timestamp', () => {
    expect(filter().handle(on(60), 12.5)).toEqual([
      { type: 'noteOn', note: { midi: 60, velocity: 80, atMs: 12.5 } },
    ])
  })

  it('ignores presses softer than the threshold, and their releases', () => {
    const f = filter()
    expect(f.handle(on(60, 7), 0)).toEqual([])
    expect(f.handle(off(60), 1)).toEqual([])
    expect(f.handle(on(60, 8), 2)).toHaveLength(1)
  })

  it('shifts octaves, and releases the pitch it pressed after the shift changes', () => {
    const f = filter({ octaveShift: 1 })
    expect(brief(f.handle(on(60), 0))).toEqual(['noteOn 72'])
    f.setSettings({ ...DEFAULTS, octaveShift: -1 })
    expect(brief(f.handle(off(60), 1))).toEqual(['noteOff 72'])
  })

  it('listens to one channel when asked, and still releases what was held before', () => {
    const f = filter()
    f.handle(on(60, 80, 1), 0)
    f.setSettings({ ...DEFAULTS, channel: 2 })
    expect(brief(f.handle(on(62, 80, 1), 1))).toEqual([])
    expect(brief(f.handle(off(60, 1), 2))).toEqual(['noteOff 60'])
    expect(brief(f.handle(on(64, 80, 2), 3))).toEqual(['noteOn 64'])
  })

  it('ends a note pressed twice before pressing it again', () => {
    const f = filter()
    f.handle(on(60), 0)
    expect(brief(f.handle(on(60), 1))).toEqual(['noteOff 60', 'noteOn 60'])
  })

  it('reports only changes of the pedal', () => {
    const f = filter()
    const pedal = (value: number): MidiMessage => ({ kind: 'pedal', channel: 1, value })
    expect(brief([0, 40, 40, 127, 0].flatMap((v) => f.handle(pedal(v), 0)))).toEqual([
      'pedal 40',
      'pedal 127',
      'pedal 0',
    ])
  })

  it('releases everything when the device goes', () => {
    const f = filter()
    f.handle(on(60), 0)
    f.handle(on(64), 0)
    f.handle({ kind: 'pedal', channel: 1, value: 127 }, 0)
    expect(brief(f.releaseAll(5))).toEqual(['noteOff 60', 'noteOff 64', 'pedal 0'])
    expect(f.releaseAll(6)).toEqual([])
  })
})
