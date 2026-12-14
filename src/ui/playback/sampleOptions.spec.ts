// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { sampleOptions } from './sampleOptions'

const at = (hash: string, search = '') => sampleOptions({ hash, search })

describe('sampleOptions (milestone 14: the listening check)', () => {
  it('defaults: the default first pass, soft low-pass on, the second pass loads', () => {
    expect(at('#/')).toEqual({ softLowPass: true, stayOnFirst: false, countStarts: false })
  })

  it("reads the hash route's query, and the query before the hash", () => {
    expect(at('#/?samples=first&firstpass=pp-mf6&softlpf=off')).toEqual({
      firstPass: 'pp-mf6',
      softLowPass: false,
      stayOnFirst: true,
      countStarts: false,
    })
    expect(at('#/', '?firstpass=mp3&stats=1')).toMatchObject({
      firstPass: 'mp3',
      countStarts: true,
    })
  })

  it('an unknown candidate is ignored', () => {
    expect(at('#/?firstpass=nope')).not.toHaveProperty('firstPass')
  })
})
