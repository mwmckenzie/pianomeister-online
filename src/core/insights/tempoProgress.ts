import type { Passage } from '../analysis/Passage'
import { passageKey } from '../analysis/passageKey'
import { passageOf } from '../analysis/passageOf'
import { countsForTempo } from '../stats/countsForTempo'
import type { PlayRecord } from '../stats/PlayRecord'
import { withKeyboard } from '../stats/withKeyboard'
import { dayKeyOf } from './dayKeyOf'
import type { TempoPoint } from './TempoPoint'
import { weekStartKey } from './weekStartKey'

/**
 * Tempo progress for a passage (m7-7 decision 20, milestone 18): per calendar week (from the day key
 * `from`), the highest tempo % played on exactly that song, bars and hands, whatever else the setup
 * was. Recorded with the keyboard, a record counts only with a time through kept (decision E).
 * Weeks without such play are left out. Oldest first.
 */
export function tempoProgress(
  records: readonly PlayRecord[],
  passage: Passage,
  from: string,
  weekStart: number,
  timeZone?: string,
): readonly TempoPoint[] {
  const keyOf = dayKeyOf(timeZone)
  const key = passageKey(passage)
  const best = new Map<string, { tempo: number; keyboard: boolean }>()
  for (const r of records) {
    if (r.tempoPercent === undefined || !countsForTempo(r)) continue
    const own = passageOf(r)
    if (own === null || passageKey(own) !== key) continue
    const day = keyOf(r.startedAt)
    if (day < from) continue
    const week = weekStartKey(day, weekStart)
    const was = best.get(week)
    const keyboard = withKeyboard(r)
    if (was === undefined || r.tempoPercent > was.tempo) {
      best.set(week, { tempo: r.tempoPercent, keyboard })
    } else if (r.tempoPercent === was.tempo && keyboard) {
      best.set(week, { ...was, keyboard })
    }
  }
  return [...best]
    .map(([week, { tempo, keyboard }]) => ({ week, tempo, keyboard }))
    .sort((a, b) => (a.week < b.week ? -1 : 1))
}
