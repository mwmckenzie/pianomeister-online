import { CALIBRATION } from './CALIBRATION'

/** Every counted note's press, for the player to see what was measured. */
interface Presses {
  /** Whole ms against each counted note, late positive; null: it got no press. */
  readonly pressesMs: readonly (number | null)[]
  /** The press left out, by its place in `pressesMs`. */
  readonly leftOut: number | null
  /** The middle of the others, whole ms; null when a note got no press. */
  readonly middleMs: number | null
}

export type CalibrationResult = Presses &
  (
    | { readonly ok: true; readonly offsetMs: number; readonly spreadMs: number }
    /** `missed`: not every note got a press; `uneven`: too far apart; `range`: too far off. */
    | { readonly ok: false; readonly reason: 'missed' }
    | { readonly ok: false; readonly reason: 'uneven' | 'range'; readonly spreadMs: number }
  )

/**
 * The input offset from presses along with notes, both in seconds of audio time: the median of the
 * presses' delays after the practice notes, without the worst of them (anyone slips once). The
 * spread is how far the furthest of the rest was from it. Positive: the keyboard's notes come late.
 */
export function calibrate(notes: readonly number[], presses: readonly number[]): CalibrationResult {
  const half = 30 / CALIBRATION.bpm
  const delays = notes.slice(CALIBRATION.practice).map((note) =>
    // The press nearest the note, within half a beat of it.
    presses.reduce<number | null>((best, press) => {
      const delay = (press - note) * 1000
      if (Math.abs(delay) >= half * 1000) return best
      return best === null || Math.abs(delay) < Math.abs(best) ? delay : best
    }, null),
  )
  const pressesMs = delays.map((d) => (d === null ? null : Math.round(d)))
  const all = delays.filter((d) => d !== null)
  if (all.length < delays.length || all.length < 2) {
    return { ok: false, reason: 'missed', pressesMs, leftOut: null, middleMs: null }
  }
  const first = median(all)
  const leftOut = all.reduce(
    (worst, d, i) => (Math.abs(d - first) > Math.abs((all[worst] as number) - first) ? i : worst),
    0,
  )
  const kept = all.filter((_, i) => i !== leftOut)
  const middle = median(kept)
  const spreadMs = Math.round(Math.max(...kept.map((d) => Math.abs(d - middle))))
  const offsetMs = Math.round(middle)
  const measured = { pressesMs, leftOut, middleMs: offsetMs, spreadMs }
  if (spreadMs > CALIBRATION.maxSpreadMs) return { ok: false, reason: 'uneven', ...measured }
  if (offsetMs < CALIBRATION.minMs || offsetMs > CALIBRATION.maxMs) {
    return { ok: false, reason: 'range', ...measured }
  }
  return { ok: true, offsetMs, ...measured }
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}
