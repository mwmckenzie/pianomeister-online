// @vitest-environment node
import type { InterleavedBufferAttribute } from 'three'
import { describe, expect, it } from 'vitest'

import type { NoteInstance } from '../model/NoteInstance'
import { NEVER_LET_GO, noteGeometry, setLetGo } from './noteGeometry'

const note = (id: string, startTick: number): NoteInstance => ({
  id,
  midi: 60,
  x: 0,
  width: 1,
  isBlack: false,
  startTick,
  endTick: startTick + 480,
  headEndTick: startTick + 30,
  velocity: 80,
  colorIndex: 0,
  hand: 'right',
  deck: 0,
})

describe('noteGeometry', () => {
  it('holds each note to its end until told where its hand lets go (the pedal tail)', () => {
    const notes = [note('a', 0), note('b', 480)]
    const geometry = noteGeometry(notes)
    const letGo = () => geometry.getAttribute('aLetGo') as InterleavedBufferAttribute
    expect([letGo().getX(0), letGo().getX(1)]).toEqual([NEVER_LET_GO, NEVER_LET_GO])
    setLetGo(geometry, notes, (n) => (n.id === 'b' ? 600 : undefined))
    expect([letGo().getX(0), letGo().getX(1)]).toEqual([NEVER_LET_GO, 600])
    setLetGo(geometry, notes, () => undefined)
    expect(letGo().getX(1)).toBe(NEVER_LET_GO)
  })
})
