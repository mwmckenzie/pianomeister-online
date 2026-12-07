import type { RollingCages } from '@/core/cages/rolling/RollingCages'
import type { RollingSettings } from '@/core/cages/rolling/RollingSettings'

import { HandsWorkerClient } from '../hands/HandsWorkerClient'
import { cagePlanInput } from './cagePlanInput'
import type { LoadedSong } from './LoadedSong'

/**
 * Plans a loaded song's rolling hand cages in a worker of its own (milestone 11.5), so a plan
 * never waits behind the library's background hand detection. Plans are kept per loaded song
 * (a change of hands makes a new one) and planner settings, so going back to a setting or a
 * style costs nothing.
 */
export class RollingCagePlanner {
  private readonly worker = new HandsWorkerClient()
  private readonly plans = new WeakMap<LoadedSong, Map<string, Promise<RollingCages>>>()

  plan(loaded: LoadedSong, settings: RollingSettings): Promise<RollingCages> {
    const key = [settings.comfortSpan, settings.maxStretch, settings.balance, settings.minWidth].join()
    let byKey = this.plans.get(loaded)
    if (byKey === undefined) {
      byKey = new Map()
      this.plans.set(loaded, byKey)
    }
    let plan = byKey.get(key)
    if (plan === undefined) {
      plan = this.worker.planCages(cagePlanInput(loaded, settings))
      // A failed plan isn't kept: the next ask tries again.
      plan.catch(() => byKey.delete(key))
      byKey.set(key, plan)
    }
    return plan
  }
}
