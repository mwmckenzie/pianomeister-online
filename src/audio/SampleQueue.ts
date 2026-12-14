/** What a queue run gives back: the files loaded, and those that failed twice. */
interface QueueResult<B> {
  readonly loaded: ReadonlyMap<string, B>
  readonly failed: readonly string[]
}

/**
 * Loads samples a few at a time (milestone 14): smplr's own loader starts every file at once.
 * Each free slot takes the waiting sample with the lowest rank, read at that moment, so a change
 * of song reorders what's left. A sample that fails is tried once more.
 */
export class SampleQueue<B> {
  private stopped = false

  constructor(private readonly load: (sample: string) => Promise<B>) {}

  /** No new loads start; runs in progress return what they have. */
  stop(): void {
    this.stopped = true
  }

  get isStopped(): boolean {
    return this.stopped
  }

  /** Loads `samples`, at most `limit` at once. */
  async run(
    samples: readonly string[],
    limit: number,
    rank: (sample: string) => number,
    onLoaded?: (sample: string, buffer: B) => void,
  ): Promise<QueueResult<B>> {
    const waiting = samples.map((sample) => ({ sample, tries: 0 }))
    const loaded = new Map<string, B>()
    const failed: string[] = []
    const next = () => {
      if (this.stopped || waiting.length === 0) return undefined
      let best = 0
      let bestRank = rank((waiting[0] as { sample: string }).sample)
      for (let i = 1; i < waiting.length; i++) {
        const r = rank((waiting[i] as { sample: string }).sample)
        if (r < bestRank) [best, bestRank] = [i, r]
      }
      return waiting.splice(best, 1)[0]
    }
    const worker = async () => {
      for (let item = next(); item !== undefined; item = next()) {
        try {
          const buffer = await this.load(item.sample)
          if (this.stopped) return
          loaded.set(item.sample, buffer)
          onLoaded?.(item.sample, buffer)
        } catch (error) {
          if (item.tries === 0) waiting.push({ sample: item.sample, tries: 1 })
          else {
            failed.push(item.sample)
            console.error(`Piano sample ${item.sample} failed to load:`, error)
          }
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(limit, samples.length) }, worker))
    return { loaded, failed }
  }
}
