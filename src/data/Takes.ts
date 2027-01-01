import { Dexie } from 'dexie'

import { isCalibratedTake } from '@/core/play/isCalibratedTake'
import type { Take } from '@/core/play/Take'

import type { PianoMeisterDb } from './PianoMeisterDb'

/**
 * What the player played (milestone 17), raw. A take is written with its play record (PlayLog) and
 * goes with it; here is only what the app asks about them.
 */
export class Takes {
  constructor(private readonly db: PianoMeisterDb) {}

  /** A profile's takes of one song that have playing in them. */
  countForSong(profileId: string, songId: string): Promise<number> {
    return this.db.takes
      .where('[profileId+songId]')
      .equals([profileId, songId])
      .filter((take) => take.noteCount > 0)
      .count()
  }

  /** The songs a profile has takes of, read from the index alone. */
  async songIds(profileId: string): Promise<readonly string[]> {
    const keys = await this.db.takes
      .where('[profileId+songId]')
      .between([profileId, Dexie.minKey], [profileId, Dexie.maxKey])
      .uniqueKeys()
    return (keys as unknown as [string, string][]).map(([, songId]) => songId)
  }

  /**
   * A profile's takes of one song the analysis goes by, oldest first: all that were recorded with a
   * calibrated keyboard.
   */
  async calibratedForSong(profileId: string, songId: string): Promise<readonly Take[]> {
    const takes = await this.db.takes
      .where('[profileId+songId]')
      .equals([profileId, songId])
      .filter(isCalibratedTake)
      .toArray()
    return takes.sort((a, b) => a.startedAt - b.startedAt)
  }

  /** One of those, by its id. */
  async calibrated(profileId: string, songId: string, id: string): Promise<Take | null> {
    const take = await this.db.takes.get(id)
    if (take === undefined || take.profileId !== profileId || take.songId !== songId) return null
    return isCalibratedTake(take) ? take : null
  }

  /** Every profile's: what a backup would hold. */
  count(): Promise<number> {
    return this.db.takes.count()
  }
}
