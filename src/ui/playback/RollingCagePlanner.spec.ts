import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { LoadedSong } from './LoadedSong'
import { RollingCagePlanner } from './RollingCagePlanner'

const planCages = vi.fn<(input: unknown) => Promise<unknown>>((input) => Promise.resolve({ input }))

vi.mock('../hands/HandsWorkerClient', () => ({
  HandsWorkerClient: class {
    planCages = planCages
  },
}))
vi.mock('./cagePlanInput', () => ({
  cagePlanInput: (_loaded: unknown, _settings: unknown, region: unknown) => ({ region }),
}))

const SETTINGS = { comfortSpan: 7, maxStretch: 12, balance: 0.5, minWidth: 5 }
const song = {} as LoadedSong
const bars5to8 = { startTick: 5760, endTick: 11520 }

describe('RollingCagePlanner', () => {
  beforeEach(() => planCages.mockClear())

  it('keeps a loop’s plan by its range: the same loop again is planned once (review round 8)', async () => {
    const planner = new RollingCagePlanner()
    const first = planner.plan(song, SETTINGS, bars5to8)
    planner.plan(song, SETTINGS, null)
    planner.plan(song, SETTINGS, { startTick: 0, endTick: 5760 })
    expect(planner.plan(song, SETTINGS, { ...bars5to8 })).toBe(first)
    expect(planCages).toHaveBeenCalledTimes(3)
    await first
  })

  it('plans again for other settings', () => {
    const planner = new RollingCagePlanner()
    planner.plan(song, SETTINGS, bars5to8)
    planner.plan(song, { ...SETTINGS, maxStretch: 14 }, bars5to8)
    expect(planCages).toHaveBeenCalledTimes(2)
  })
})
