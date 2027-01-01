import type { Take } from '@/core/play/Take'
import type { PlayRecord } from '@/core/stats/PlayRecord'
import type { RecorderWrite } from '@/core/stats/RecorderWrite'
import type { Session } from '@/core/stats/Session'

import type { PianoMeisterDb } from './PianoMeisterDb'
import { writeAtOnce } from './writeAtOnce'

/** The raw play log and sessions (brief decision 70): every write goes through here. */
export class PlayLog {
  constructor(private readonly db: PianoMeisterDb) {}

  /**
   * Stores a recorder write with the takes that changed: all upserts, so a stretch is rewritten as
   * it grows. At once: the last of them comes as the page is being left.
   */
  async write(write: RecorderWrite, takes: readonly Take[] = []): Promise<void> {
    const { db } = this
    await writeAtOnce(db, [
      { table: db.playRecords, put: write.record },
      { table: db.sessions, put: write.session },
      ...takes.map((take) => ({ table: db.takes, put: take })),
    ])
  }

  /**
   * A take again, with a note that arrived after its record was written. What was found in it
   * without that note goes, so that it's known to need counting again.
   */
  async writeTakes(takes: readonly Take[]): Promise<void> {
    const { db } = this
    await writeAtOnce(
      db,
      takes.flatMap((take) => [
        { table: db.takes, put: take },
        { table: db.takeAnalyses, delete: take.id },
      ]),
    )
  }

  /** What the analysis found in these records' takes: that alone, so a growing record isn't undone. */
  async setKeptLoops(records: readonly Pick<PlayRecord, 'id' | 'keptLoops'>[]): Promise<void> {
    await this.db.playRecords.bulkUpdate(
      records.map(({ id, keptLoops }) => ({ key: id, changes: { keptLoops } })),
    )
  }

  /** Every profile's records (the Profiles tab totals each profile). */
  allRecords(): Promise<PlayRecord[]> {
    return this.db.playRecords.toArray()
  }

  records(profileId: string): Promise<PlayRecord[]> {
    return this.db.playRecords.where('profileId').equals(profileId).toArray()
  }

  /** The profile's most recent session, which the next playback may continue. */
  async lastSession(profileId: string): Promise<Session | null> {
    const last = await this.db.sessions
      .where('[profileId+endedAt]')
      .between([profileId, -Infinity], [profileId, Infinity])
      .last()
    return last ?? null
  }
}
