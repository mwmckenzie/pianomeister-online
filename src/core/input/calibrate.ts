import { CALIBRATION } from './CALIBRATION'

export type CalibrationResult =
  | { readonly ok: true; readonly offsetMs: number; readonly spreadMs: number }
  /** `missed`: not every click got a tap; `uneven`: the taps were too far apart; `range`: too far off. */
  | { readonly ok: false; readonly reason: 'missed' }
  | { readonly ok: false; readonly reason: 'uneven' | 'range'; readonly spreadMs: number }

/**
 * The input offset from taps along with clicks, both in seconds of audio time: the median of the
 * taps' delays after the first few clicks, without the worst of them (anyone slips once). The
 * spread is how far the furthest of the rest was from it. Positive: the keyboard's notes come late.
 */
export function calibrate(clicks: readonly number[], taps: readonly number[]): CalibrationResult {
  const half = 30 / CALIBRATION.bpm
  const delays: number[] = []
  for (const click of clicks.slice(CALIBRATION.ignored)) {
    // The tap nearest the click, within half a beat of it.
    const nearest = taps.reduce<number | null>((best, tap) => {
      const delay = tap - click
      if (Math.abs(delay) >= half) return best
      return best === null || Math.abs(delay) < Math.abs(best) ? delay : best
    }, null)
    if (nearest === null) return { ok: false, reason: 'missed' }
    delays.push(nearest * 1000)
  }
  if (delays.length < 2) return { ok: false, reason: 'missed' }
  const all = median(delays)
  delays.sort((a, b) => Math.abs(a - all) - Math.abs(b - all)).pop()
  const middle = median(delays)
  const spreadMs = Math.round(Math.max(...delays.map((d) => Math.abs(d - middle))))
  if (spreadMs > CALIBRATION.maxSpreadMs) return { ok: false, reason: 'uneven', spreadMs }
  const offsetMs = Math.round(middle)
  if (offsetMs < CALIBRATION.minMs || offsetMs > CALIBRATION.maxMs) {
    return { ok: false, reason: 'range', spreadMs }
  }
  return { ok: true, offsetMs, spreadMs }
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}
