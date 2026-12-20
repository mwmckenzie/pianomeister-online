// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { bookmarkInBrackets } from './bookmarkInBrackets'

describe('bookmarkInBrackets', () => {
  it('names the bookmark after the bars, shortened when long', () => {
    expect(bookmarkInBrackets('B section', 'Bars 17–32')).toBe(' (B section)')
    expect(bookmarkInBrackets('The very long name of a bookmark', 'Bars 1–4')).toBe(
      ' (The very long name of a…)',
    )
  })

  it('says nothing without a name of its own', () => {
    expect(bookmarkInBrackets(null, 'Bars 1–4')).toBe('')
    expect(bookmarkInBrackets('  ', 'Bars 1–4')).toBe('')
    expect(bookmarkInBrackets('Bars 1–4', 'Bars 1–4')).toBe('')
  })
})
