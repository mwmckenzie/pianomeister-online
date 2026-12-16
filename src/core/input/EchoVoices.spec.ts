// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { EchoVoices } from './EchoVoices'

function setup() {
  const log: string[] = []
  let id = 0
  const voices = new EchoVoices((midi) => {
    const n = ++id
    log.push(`start ${midi}`)
    return () => log.push(`stop ${midi}${n > 1 ? ` (${n})` : ''}`)
  })
  const note = (midi: number) => ({ midi, velocity: 70, atMs: 0 })
  return {
    log,
    voices,
    on: (midi: number) => voices.noteOn(note(midi)),
    off: (midi: number) => voices.noteOff(note(midi)),
    pedal: (value: number) => voices.pedal({ value, atMs: 0 }),
  }
}

describe('EchoVoices', () => {
  it('stops a note on its release', () => {
    const { log, on, off } = setup()
    on(60)
    off(60)
    off(60)
    expect(log).toEqual(['start 60', 'stop 60'])
  })

  it('holds released notes under the pedal until it comes up, but not keys still down', () => {
    const { log, on, off, pedal } = setup()
    pedal(127)
    on(60)
    off(60)
    on(64)
    expect(log).toEqual(['start 60', 'start 64'])
    pedal(63)
    expect(log).toEqual(['start 60', 'start 64', 'stop 60'])
    off(64)
    expect(log).toContain('stop 64 (2)')
  })

  it('cuts the earlier sound of a key struck again', () => {
    const { log, on, off, pedal } = setup()
    pedal(127)
    on(60)
    off(60)
    on(60)
    expect(log).toEqual(['start 60', 'stop 60', 'start 60'])
  })

  it('stops everything at once', () => {
    const { log, voices, on } = setup()
    on(60)
    on(64)
    voices.stopAll()
    expect(log.filter((l) => l.startsWith('stop'))).toHaveLength(2)
  })
})
