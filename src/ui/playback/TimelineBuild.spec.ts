import { describe, expect, it, vi } from 'vitest'

import type { EngineSong } from '@/engine/EngineSong'
import type { SongBuild } from '@/engine/SongBuild'
import { TimelineBuild } from './TimelineBuild'

/** An engine build of two steps. */
function engineBuild(): SongBuild & { steps: number } {
  const build = {
    steps: 0,
    song: {} as EngineSong,
    get done() {
      return build.steps >= 2
    },
    step: () => ++build.steps >= 2,
    discard: vi.fn<() => void>(),
  }
  return build
}

describe('TimelineBuild (milestone 11 Phase 4)', () => {
  it('builds, then places the cages in a step of their own once their plans are in', async () => {
    let arrive: (plans: string) => void = () => {}
    const place = vi.fn<(plans: string) => boolean>(() => true)
    const build = new TimelineBuild(
      engineBuild(),
      new Promise<string>((r) => (arrive = r)),
      place,
      'k',
      () => 'k',
    )
    expect(build.step()).toBe(false)
    expect(build.step()).toBe(false) // built; the cages next
    expect(build.step()).toBe('later') // their plans aren't in: no spinning
    arrive('plans')
    await Promise.resolve()
    expect(build.step()).toBe(true)
    expect(place).toHaveBeenCalledExactlyOnceWith('plans')
    expect(build.placedKey).toBe('k')
    expect(build.done).toBe(true)
  })

  it('without rolling cages it is done when built', () => {
    const build = new TimelineBuild(
      engineBuild(),
      null,
      () => true,
      'k',
      () => 'k',
    )
    expect(build.step()).toBe(false)
    expect(build.step()).toBe(true)
    expect(build.placedKey).toBeNull()
  })

  it("doesn't place plans for planner settings that changed, or that failed", async () => {
    const changed = new TimelineBuild(
      engineBuild(),
      Promise.resolve('p'),
      () => true,
      'k',
      () => 'k2',
    )
    const failed = new TimelineBuild(
      engineBuild(),
      Promise.reject(new Error('worker')),
      () => true,
      'k',
      () => 'k',
    )
    await Promise.resolve()
    for (const build of [changed, failed]) {
      build.step()
      build.step()
      expect(build.step()).toBe(true)
      expect(build.placedKey).toBeNull()
    }
  })
})
