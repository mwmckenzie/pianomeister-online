import { isNewSession } from '../stats/isNewSession'
import type { PassageSession, SessionLoop } from './PassageSession'
import type { PassageTake } from './PassageTake'
import type { TakeAnalysis } from './TakeAnalysis'

/** A take's times are in 0.1 ms. */
const UNITS_PER_MS = 10

/**
 * The takes' times through by session, oldest first: measured ones with their figures, the others
 * with why they aren't.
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
    const analysis = analyses.get(take.id)
    const measured = new Map((analysis?.loops ?? []).map((l) => [`${l.pass}:${l.startBar}`, l]))
    const loops = (analysis?.times ?? []).map(({ pass, startBar, at, result }): SessionLoop => ({
      at: take.startedAt + at / UNITS_PER_MS,
      takeId: take.id,
      pass,
      startBar,
      tempoPercent: take.tempoPercent,
      result,
      loop: measured.get(`${pass}:${startBar}`) ?? null,
    }))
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
