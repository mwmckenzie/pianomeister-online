import { ENOUGH } from './ENOUGH'
import { measureGroup } from './measureGroup'
import { measureLoop } from './measureLoop'
import { passageKey } from './passageKey'
import { passageOfTake } from './passageOfTake'
import { passageSessions } from './passageSessions'
import type { PassageSummary } from './PassageSummary'
import type { PassageTake } from './PassageTake'
import { quantile } from './quantile'
import type { ReportInput } from './ReportInput'
import { reportPassage } from './reportPassage'
import type { SongReport } from './SongReport'
import type { TakeAnalysis } from './TakeAnalysis'

/** A song's passages and, if one is opened, its page (milestone 18): in the analysis worker. */
export function reportSong(input: ReportInput): SongReport {
  const { song, takes, rules, gapMs, holdLimitMs, calibratedAt } = input
  const analyses = new Map<string, TakeAnalysis>(input.analyses.map((a) => [a.takeId, a]))
  const byPassage = new Map<string, PassageTake[]>()
  for (const take of takes) {
    const key = passageKey(passageOfTake(take))
    byPassage.set(key, [...(byPassage.get(key) ?? []), take])
  }
  let opened: SongReport['passage'] = null
  const passages: PassageSummary[] = [...byPassage].flatMap(([key, own]) => {
    const sessions = passageSessions(own, analyses, gapMs)
    const last = sessions[sessions.length - 1]
    if (last === undefined) return []
    const passage = passageOfTake(own[0] as PassageTake)
    if (key === input.passage) {
      opened = {
        ...reportPassage(key, passage, sessions, song, rules, holdLimitMs),
        bookmarkId: own[own.length - 1]?.bookmarkId ?? null,
      }
    }
    const spreads = sessions.flatMap((s) => {
      const kept = s.loops.flatMap((l) => (l.loop === null ? [] : [l.loop]))
      if (kept.length < ENOUGH.loops) return []
      const spread = measureGroup(kept.map((l) => measureLoop(l, song, rules)))?.attackSpread
      return spread == null ? [] : [spread]
    })
    const lastKept = last.loops.filter((l) => l.loop !== null)
    return [
      {
        key,
        passage,
        phrases: passage.loop === null,
        bookmarkId: own[own.length - 1]?.bookmarkId ?? null,
        lastAt: last.loops[last.loops.length - 1]?.at ?? last.at,
        kept: sessions.reduce((n, s) => n + s.loops.filter((l) => l.loop !== null).length, 0),
        loops: sessions.reduce((n, s) => n + s.loops.length, 0),
        tempoPercent: quantile(
          (lastKept.length > 0 ? lastKept : last.loops).map((l) => l.tempoPercent),
          0.5,
        ),
        attackSpread: spreads[spreads.length - 1] ?? null,
        spreads,
      },
    ]
  })
  passages.sort((a, b) => b.lastAt - a.lastAt)

  const since = takes
    .filter((t) => calibratedAt !== null && t.startedAt >= calibratedAt)
    .flatMap((t) => (t.loops ?? []).filter((l) => l.matched > 0))
  const below = since.filter((l) => !l.kept).length
  const calibration =
    since.length >= 2 * ENOUGH.loops && below * 2 > since.length
      ? { below, loops: since.length }
      : null
  return { passages, passage: opened, calibration }
}
