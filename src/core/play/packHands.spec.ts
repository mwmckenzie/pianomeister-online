// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { packHands, unpackHands } from './packHands'

describe('packHands', () => {
  it('keeps every hand in two bits', () => {
    const letters = 'RL-RRLL-R'
    const bytes = packHands(letters)
    expect(bytes).toHaveLength(3)
    expect(unpackHands(bytes, letters.length)).toBe(letters)
    expect(unpackHands(packHands(''), 0)).toBe('')
  })
})
