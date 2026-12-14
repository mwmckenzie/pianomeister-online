// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { decodeLimit } from './decodeLimit'

describe('decodeLimit', () => {
  it('a quarter of the cores, between 2 and 6', () => {
    expect([1, 4, 8, 12, 16, 20, 32, undefined].map(decodeLimit)).toEqual([2, 2, 2, 3, 4, 5, 6, 2])
  })
})
