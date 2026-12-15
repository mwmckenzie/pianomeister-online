// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { cachesToDelete } from './cachesToDelete'

describe('cachesToDelete', () => {
  it('removes other builds’ precaches and other sample sets, nothing else', () => {
    const keys = [
      'pm-precache-old',
      'pm-precache-new',
      'pm-samples-splendid-v1',
      'pm-samples-splendid-v0',
      'someone-elses',
    ]
    expect(cachesToDelete(keys, 'pm-precache-new')).toEqual([
      'pm-precache-old',
      'pm-samples-splendid-v0',
    ])
  })
})
