import type { TimelineChangeReason } from '../transport/TimelineChangeReason'
import type { Transport } from '../transport/Transport'
import type { ClockAnchor } from './ClockAnchor'

const REASONS: Readonly<Partial<Record<TimelineChangeReason | 'wrap', ClockAnchor['reason']>>> = {
  play: 'start',
  seek: 'seek',
  resync: 'seek',
  tempo: 'tempo',
  wrap: 'wrap',
}

/** Where the song is on the clock after a change, if it's playing and the change moved it. */
export function anchorOf(
  transport: Pick<Transport, 'getTimeline' | 'activePreRoll'>,
  change: TimelineChangeReason | 'wrap',
): ClockAnchor | null {
  const reason = REASONS[change]
  const { state, clockAnchor, songAnchor, rate } = transport.getTimeline()
  if (reason === undefined || state !== 'playing') return null
  return {
    clock: clockAnchor,
    songSec: songAnchor,
    rate,
    reason,
    countInEnd: transport.activePreRoll?.endSec ?? null,
  }
}
