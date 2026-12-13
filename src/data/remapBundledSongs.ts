import type { Transaction } from 'dexie'

import type { SongRemap } from '@/core/library/SongRemap'
import type { Bookmark } from '@/core/practice/Bookmark'
import type { Playlist } from '@/core/playlists/Playlist'
import type { PlayRecord } from '@/core/stats/PlayRecord'

import type { AppStateRow } from './AppStateRow'
import type { StoredSongMeta } from './StoredSongMeta'

const LAST_OPENED = 'lastOpened:'

/**
 * Moves every table's data off replaced and dropped bundled songs (database v11, milestone 12),
 * by SongRemap's rules. Sessions carry no song ids; uploads are never touched.
 */
export async function remapBundledSongs(tx: Transaction, remap: SongRemap): Promise<void> {
  if (remap.empty) return
  await tx
    .table<PlayRecord, string>('playRecords')
    .toCollection()
    .modify((record, ref) => {
      ref.value = remap.playRecord(record)
    })
  await tx
    .table<Bookmark, string>('bookmarks')
    .toCollection()
    .modify((bookmark, ref) => {
      ref.value = remap.bookmark(bookmark)
    })
  await tx
    .table<Playlist, string>('playlists')
    .toCollection()
    .modify((playlist, ref) => {
      ref.value = { ...playlist, entries: remap.entries(playlist.entries) }
    })

  // Metadata edits follow their song; the key is the song id, so rows are rewritten.
  const meta = tx.table<StoredSongMeta, string>('songMeta')
  const rows = await meta.toArray()
  const moved = remap.moved(Object.fromEntries(rows.map((r) => [r.songId, r.edit])))
  await meta.clear()
  await meta.bulkPut(Object.entries(moved).map(([songId, edit]) => ({ songId, edit })))

  // What describes the old file goes with it.
  for (const name of ['meterOverrides', 'handDetections']) {
    const table = tx.table<{ songId: string }, string>(name)
    const gone = (await table.toCollection().primaryKeys()).filter((id) => !remap.keepsFileData(id))
    await table.bulkDelete(gone)
  }
  await tx
    .table<{ songId: string }, [string, string]>('handAssignments')
    .filter((a) => !remap.keepsFileData(a.songId))
    .delete()

  // Each profile's last opened song.
  const appState = tx.table<AppStateRow, string>('appState')
  for (const row of await appState.where('key').startsWith(LAST_OPENED).toArray()) {
    let value: { songId: string; bookmarkId: string | null }
    try {
      value = JSON.parse(row.value) as typeof value
    } catch {
      continue
    }
    const next = remap.lastOpened(value)
    if (next === null) await appState.delete(row.key)
    else if (next !== value) await appState.put({ key: row.key, value: JSON.stringify(next) })
  }
}
