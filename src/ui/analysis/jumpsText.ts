import type { SpreadCause } from '@/core/analysis/SpreadCause'

/** More bars than this aren't listed. */
const LISTED = 3

/** Which pauses or jumps ahead most of an attack spread comes from: "Mostly a pause at bar 94." */
export function jumpsText({ at }: Extract<SpreadCause, { kind: 'jumps' }>): string {
  const pauses = at.some((j) => j.ms > 0)
  const ahead = at.some((j) => j.ms < 0)
  const many = at.length > 1
  const what =
    pauses && ahead
      ? 'pauses and jumps ahead'
      : `${many ? '' : 'a '}${pauses ? 'pause' : 'jump'}${many ? 's' : ''}${ahead ? ' ahead' : ''}`
  if (at.length > LISTED) {
    const largest = at.reduce((a, b) => (Math.abs(b.ms) > Math.abs(a.ms) ? b : a))
    return `Mostly ${what}, the longest at bar ${largest.bar}.`
  }
  const bars = at.map((j) => j.bar)
  const last = bars[bars.length - 1]
  return `Mostly ${what} at ${many ? `bars ${bars.slice(0, -1).join(', ')} and ${last}` : `bar ${last}`}.`
}
