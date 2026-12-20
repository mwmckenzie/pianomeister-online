import { isNewSession } from '../stats/isNewSession'
import type { PassageSession, SessionLoop } from './PassageSession'
import type { PassageTake } from './PassageTake'
import type { TakeAnalysis } from './TakeAnalysis'

/** A take's times are in 0.1 ms. */
const UNITS_PER_MS = 10

/**
 * The takes' times through by session, oldest first: kept ones with their analysis, those below the
 * minimum as noted. Times through with no note matched are left out, as they were never shown.
 */
export function passageSessions(
  takes: readonly PassageTake[],
  analyses: ReadonlyMap<string, TakeAnalysis>,
  gapMs: number,
): readonly PassageSession[] {
  const sorted = [...takes].sort((a, b) => a.startedAt - b.startedAt)
  const sessions: { at: number; end: number; loops: SessionLoop[] }[] = []
  let lastEnd: number | null = null
  // A take with nothing to show can still start a session: the next one with loops is in it.
  let startsNew = true
  for (const take of sorted) {
    const analysed = analyses.get(take.id)?.loops ?? []
    const kept = new Map(analysed.map((l) => [`${l.pass}:${l.startBar}`, l]))
    const loops = (take.loops ?? []).flatMap((line): SessionLoop[] => {
      const loop = kept.get(`${line.pass}:${line.startBar}`) ?? null
      if (loop === null && line.matched === 0) return []
      const at = take.startedAt + line.at / UNITS_PER_MS
      return [{ at, tempoPercent: take.tempoPercent, loop }]
    })
    const end = take.startedAt + take.end / UNITS_PER_MS
    if (isNewSession(lastEnd, take.startedAt, gapMs)) startsNew = true
    const current = sessions[sessions.length - 1]
    if (loops.length > 0) {
      if (current === undefined || startsNew) {
        sessions.push({ at: loops[0]?.at ?? take.startedAt, end, loops })
      } else {
        current.loops.push(...loops)
        current.end = Math.max(current.end, end)
      }
      startsNew = false
    }
    lastEnd = Math.max(lastEnd ?? Number.NEGATIVE_INFINITY, end)
  }
  return sessions
}
