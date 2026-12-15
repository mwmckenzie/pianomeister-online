import { describe, expect, it } from 'vitest'

import type { ProbeEvent } from '../probe/ProbeEvent'
import { attributeTask } from './attributeTask'

const event = (over: Partial<ProbeEvent>): ProbeEvent => ({
  kind: 'span',
  name: 'x',
  at: 0,
  ms: 0,
  depth: 0,
  ...over,
})

describe('attributeTask', () => {
  it('names the worker messages and the spans that ran in the frame, from the window’s start', () => {
    const events = [
      event({ kind: 'message', name: 'ticker', type: 'tick', at: 1001, ms: 0.2 }),
      event({
        kind: 'message',
        name: 'cages',
        type: 'cageBuild',
        at: 1002,
        ms: 0.1,
        workerMs: 4200,
      }),
      event({ name: 'cages: place', at: 1003, ms: 12 }),
      event({ name: 'tick: schedule', at: 1020, ms: 0.4 }),
      event({ name: 'cages: place', at: 2000, ms: 30 }),
    ]
    const scripts = [{ name: 'Worker.onmessage', ms: 15 }]
    expect(attributeTask({ start: 1000, ms: 40, scripts }, events, 500)).toEqual({
      at: 500,
      ms: 40,
      scripts,
      messages: [{ worker: 'cages', type: 'cageBuild', ms: 0.1, workerMs: 4200 }],
      spans: [{ name: 'cages: place', ms: 12 }],
    })
  })

  it('gives a frame that began before the window a negative start', () => {
    expect(attributeTask({ start: 100, ms: 900, scripts: [] }, [], 500).at).toBe(-400)
  })
})
