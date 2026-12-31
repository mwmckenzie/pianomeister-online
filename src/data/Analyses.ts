import type { PianoMeisterDb } from './PianoMeisterDb'
import type { StoredAnalysis } from './StoredAnalysis'

/** The stored analyses of takes (milestone 18): a cache beside them. */
export class Analyses {
  constructor(private readonly db: PianoMeisterDb) {}

  /** Those of these takes, in their order; undefined for one without. */
  get(takeIds: readonly string[]): Promise<(StoredAnalysis | undefined)[]> {
    return this.db.takeAnalyses.bulkGet([...takeIds])
  }

  /** Only for takes that are still there: one may have been deleted while it was analysed. */
  async put(analyses: readonly StoredAnalysis[]): Promise<void> {
    const { db } = this
    await db.transaction('rw', [db.takes, db.takeAnalyses], async () => {
      const there = new Set(
        await db.takes
          .where('id')
          .anyOf(analyses.map((a) => a.takeId))
          .primaryKeys(),
      )
      await db.takeAnalyses.bulkPut(analyses.filter((a) => there.has(a.takeId)))
    })
  }
}
