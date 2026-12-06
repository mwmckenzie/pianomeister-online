import { describe, expect, it } from 'vitest'

import { parseSongMemories } from './parseSongMemories'

describe('parseSongMemories', () => {
  it('reads tempo and loop per profile and song', () => {
    expect(
      parseSongMemories({
        me: { a: { tempo: 80, loop: { startBar: 5, endBar: 8 } }, b: { tempo: 60 } },
      }),
    ).toEqual({ me: { a: { tempo: 80, loop: { startBar: 5, endBar: 8 } }, b: { tempo: 60 } } })
  })

  it('drops what is malformed, keeping the rest', () => {
    expect(
      parseSongMemories({
        me: {
          a: { tempo: 0, loop: { startBar: 8, endBar: 5 } },
          b: { tempo: 'fast', loop: { startBar: 2, endBar: 3 } },
          c: null,
        },
        you: 'nope',
      }),
    ).toEqual({ me: { b: { loop: { startBar: 2, endBar: 3 } } } })
  })

  it('reads nothing from what is not an object', () => {
    expect(parseSongMemories(null)).toEqual({})
    expect(parseSongMemories([1, 2])).toEqual({})
    expect(parseSongMemories('x')).toEqual({})
  })
})
