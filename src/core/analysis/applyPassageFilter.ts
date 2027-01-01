import type { AppliedFilter } from './AppliedFilter'
import type { CompareRange } from './CompareRange'
import { ENOUGH } from './ENOUGH'
import type { PassageFilter } from './PassageFilter'
import type { PassageSession } from './PassageSession'
import { sessionTempos } from './sessionTempos'

const DAY_MS = 86_400_000
const REACH: Readonly<Record<CompareRange, number>> = {
  none: 0,
  d7: 7 * DAY_MS,
  d30: 30 * DAY_MS,
  d90: 90 * DAY_MS,
  all: Infinity,
}

/** The session, tempo and comparison a page shows: what was picked, where that can be. */
export function applyPassageFilter(
  sessions: readonly PassageSession[],
  filter: PassageFilter,
): AppliedFilter {
  const pickable = (session: PassageSession) =>
    sessionTempos(session).filter((t) => t.measured >= ENOUGH.loops)
  const picked =
    filter.primaryAt === null ? -1 : sessions.findIndex((s) => s.at === filter.primaryAt)
  const latest = sessions.reduce((found, s, i) => (pickable(s).length > 0 ? i : found), -1)
  const primary = picked >= 0 ? picked : latest >= 0 ? latest : sessions.length - 1
  const session = sessions[primary]
  if (session === undefined) {
    return { primary, tempoPercent: null, range: filter.range, compared: [] }
  }

  const tempi = pickable(session)
  // Of two played as much, the faster.
  const most = [...tempi].sort((a, b) => b.measured - a.measured || b.tempoPercent - a.tempoPercent)
  const isThere = tempi.some((t) => t.tempoPercent === filter.tempoPercent)
  return {
    primary,
    tempoPercent: isThere ? filter.tempoPercent : (most[0]?.tempoPercent ?? null),
    range: filter.range,
    compared:
      filter.range === 'none'
        ? []
        : sessions
            .slice(0, primary)
            .flatMap((s, i) => (session.at - s.at <= REACH[filter.range] ? [i] : [])),
  }
}
