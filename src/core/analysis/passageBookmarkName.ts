import type { Bookmark } from '../practice/Bookmark'
import { isFullSongId } from '../practice/fullSongId'
import type { PlayRecord } from '../stats/PlayRecord'

/**
 * The own name of the bookmark a passage was last practised with, for the brackets after its bars
 * (decision F); null for Full song, another setup, a deleted bookmark or a name made up by the app.
 */
export function passageBookmarkName(
  records: readonly Pick<PlayRecord, 'bookmarkId' | 'startedAt'>[],
  bookmark: (id: string) => Pick<Bookmark, 'name' | 'autoName'> | undefined,
): string | null {
  let last: Pick<PlayRecord, 'bookmarkId' | 'startedAt'> | undefined
  for (const r of records) if (last === undefined || r.startedAt >= last.startedAt) last = r
  const id = last?.bookmarkId ?? null
  if (id === null || isFullSongId(id)) return null
  const own = bookmark(id)
  return own === undefined || own.autoName === true ? null : own.name
}
