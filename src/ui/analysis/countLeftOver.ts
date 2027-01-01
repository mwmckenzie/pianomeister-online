/**
 * Counts what an earlier visit left uncounted (issue #80): a take is stored at once, but how many of
 * its times through could be measured is worked out later, and never was if the page closed first.
 * One song at a time, each only once the browser has nothing else to do; a song that fails is
 * reported, and the rest go on.
 */
export async function countLeftOver(options: {
  /** The songs with practice still uncounted. */
  readonly songs: () => Promise<readonly string[]>
  /** Resolves when the browser has time. */
  readonly idle: () => Promise<void>
  /** Asked before each song: another profile's songs are no longer wanted. */
  readonly wanted: () => boolean
  /** Counts one song's, never while a song plays. */
  readonly count: (songId: string) => Promise<void>
  readonly onFailed: (songId: string, error: unknown) => void
}): Promise<void> {
  await options.idle()
  for (const songId of await options.songs()) {
    await options.idle()
    if (!options.wanted()) return
    try {
      await options.count(songId)
    } catch (e) {
      options.onFailed(songId, e)
    }
  }
}
