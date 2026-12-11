import type { SongBuild } from '@/engine/SongBuild'

/**
 * A playlist timeline built ahead with its rolling cages placed on it before it's shown
 * (milestone 11 Phase 4), so the seam's swap doesn't place them. The cages' plans come from the
 * hands worker; until they arrive the build waits ('later'). Shown before then, or with plans
 * that no longer fit, the cages are placed after the swap as before (`placedKey` null).
 */
export class TimelineBuild<Plans> implements SongBuild {
  private plans: Plans | 'failed' | null = null
  private placed = false
  /** The planner settings its cages were placed with, or null: place them after the swap. */
  placedKey: string | null = null

  constructor(
    readonly inner: SongBuild,
    /** Null: no rolling cages to place (another style, or cages off). */
    plans: Promise<Plans> | null,
    /** Places the cages on `inner`'s parts; false if it couldn't. */
    private readonly place: (plans: Plans) => boolean,
    private readonly key: string,
    private readonly currentKey: () => string,
  ) {
    if (plans === null) this.placed = true
    else {
      plans.then(
        (p) => (this.plans = p),
        () => (this.plans = 'failed'),
      )
    }
  }

  get song() {
    return this.inner.song
  }

  get done(): boolean {
    return this.inner.done && this.placed
  }

  step(): boolean | 'later' {
    if (!this.inner.done) {
      const built = this.inner.step()
      // The cages in a step of their own.
      return built === true ? this.placed : built
    }
    if (this.placed) return true
    if (this.plans === null) return 'later'
    if (this.plans !== 'failed' && this.currentKey() === this.key && this.place(this.plans)) {
      this.placedKey = this.key
    }
    this.placed = true
    return true
  }

  discard(): void {
    this.inner.discard()
  }
}
