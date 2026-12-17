import type { PianoMeisterDb } from './PianoMeisterDb'

/**
 * What the player played (milestone 17), raw. A take is written with its play record (PlayLog) and
 * goes with it; here is only what the app asks about them.
 */
export class Takes {
  constructor(private readonly db: PianoMeisterDb) {}

  /** A profile's takes of one song that have playing in them, not only loops below the minimum. */
  countForSong(profileId: string, songId: string): Promise<number> {
    return this.db.takes
      .where('[profileId+songId]')
      .equals([profileId, songId])
      .filter((take) => take.noteCount > 0)
      .count()
  }

  /** Every profile's: what a backup would hold. */
  count(): Promise<number> {
    return this.db.takes.count()
  }
}
