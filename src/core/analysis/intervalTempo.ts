import type { Onset } from './loopOnsets'

/** Moments further apart than this, in beats, may have a pause between them. */
const MAX_BEATS = 3

/**
 * The tempo between one matched moment and the next, in percent of the tempo set (100 is the
 * song's): the middle one, each counting for as long as it lasts. It doesn't know how far from the
 * song the player was, so it can check a drift. It leaves out the pauses, which a drift has in it:
 * someone who hurries and waits is faster by this than by their drift.
 */
export function intervalTempo(onsets: readonly Onset[], tempoPercent: number): number | null {
  const intervals = onsets
    .slice(1)
    .flatMap((to, i) => {
      const from = onsets[i] as Onset
      const sec = to.sec - from.sec
      if (sec > MAX_BEATS * from.beatSec * 1.001) return []
      const written = (sec * 100_000) / tempoPercent
      const played = written + to.offsetMs - from.offsetMs
      return played <= 0 ? [] : [{ percent: (100 * written) / played, written }]
    })
    .sort((a, b) => a.percent - b.percent)
  const half = intervals.reduce((sum, { written }) => sum + written, 0) / 2
  let sum = 0
  for (const { percent, written } of intervals) {
    sum += written
    if (sum >= half) return percent
  }
  return null
}
