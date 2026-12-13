import type { Bookmark } from '../practice/Bookmark'
import type { PlayRecord } from '../stats/PlayRecord'
import type { SongReplacements } from './SongReplacements'

const FULL = 'full:'

/**
 * Moves stored data off replaced bundled songs (milestone 12, plan section 5), one rule per kind
 * of data, for the database upgrade, backup and playlist imports and the per-song memory alike:
 *
 * - plays, playlist entries, bookmarks, metadata edits, the last opened song and song memory
 *   follow a replaced song to its new id; a bookmark is marked "check the bars" when the new
 *   file's bar count or meter differ;
 * - hand assignments, detections and meter overrides of a replaced song go: they describe the
 *   old file's voices and bars;
 * - a dropped song keeps everything, shown as a missing song, except the last opened song and
 *   song memory, which only mean something for a song that exists.
 *
 * Ids the library has are left alone (`present`): an upload of the old file, say.
 */
export class SongRemap {
  private readonly renamed: SongReplacements['renamed']
  private readonly dropped: ReadonlySet<string>

  constructor(replacements: SongReplacements, present: ReadonlySet<string> = new Set()) {
    this.renamed = Object.fromEntries(
      Object.entries(replacements.renamed).filter(([id]) => !present.has(id)),
    )
    this.dropped = new Set(replacements.dropped.filter((id) => !present.has(id)))
  }

  /** The id a song's data belongs to now. */
  id(songId: string): string {
    return this.renamed[songId]?.newId ?? songId
  }

  isReplaced(songId: string): boolean {
    return this.renamed[songId] !== undefined
  }

  isDropped(songId: string): boolean {
    return this.dropped.has(songId)
  }

  /** A bookmark or the setup of a play: a bookmark id, `full:<songId>`, or anything else. */
  setupId(id: string): string
  setupId(id: string | null): string | null
  setupId(id: string | null): string | null {
    return id !== null && id.startsWith(FULL) ? FULL + this.id(id.slice(FULL.length)) : id
  }

  bookmark(b: Bookmark): Bookmark {
    const to = this.renamed[b.songId]
    if (to === undefined) return b
    return to.sameBars ? { ...b, songId: to.newId } : { ...b, songId: to.newId, checkBars: true }
  }

  playRecord(r: PlayRecord): PlayRecord {
    if (!this.isReplaced(r.songId) && r.bookmarkId === this.setupId(r.bookmarkId)) return r
    return { ...r, songId: this.id(r.songId), bookmarkId: this.setupId(r.bookmarkId) }
  }

  /** Playlist entries: each follows its song. */
  entries<T extends { readonly songId: string }>(entries: readonly T[]): T[] {
    return entries.map((e) => (this.isReplaced(e.songId) ? { ...e, songId: this.id(e.songId) } : e))
  }

  /** Data kept by song id that follows a replaced song (metadata edits); the new id's own wins. */
  moved<T>(bySong: Readonly<Record<string, T>>): Record<string, T> {
    const out: Record<string, T> = {}
    for (const [songId, value] of Object.entries(bySong)) {
      if (!this.isReplaced(songId)) out[songId] = value
    }
    for (const [songId, value] of Object.entries(bySong)) {
      const to = this.id(songId)
      if (this.isReplaced(songId) && !(to in out)) out[to] = value
    }
    return out
  }

  /** Data that describes the old file (hand assignments, detections, meter overrides) goes. */
  keepsFileData(songId: string): boolean {
    return !this.isReplaced(songId)
  }

  /** The last opened song: follows its song; gone with a dropped one (start falls back). */
  lastOpened<T extends { readonly songId: string; readonly bookmarkId: string | null }>(
    value: T,
  ): T | null {
    if (this.isDropped(value.songId)) return null
    if (!this.isReplaced(value.songId)) return value
    return { ...value, songId: this.id(value.songId), bookmarkId: this.setupId(value.bookmarkId) }
  }

  /** Per profile, per song (the toggles' memory): follows a replaced song, goes with a dropped one. */
  songMemories<T>(
    byProfile: Readonly<Record<string, Readonly<Record<string, T>>>>,
  ): Record<string, Record<string, T>> {
    const out: Record<string, Record<string, T>> = {}
    for (const [profile, songs] of Object.entries(byProfile)) {
      const kept = Object.fromEntries(Object.entries(songs).filter(([id]) => !this.isDropped(id)))
      out[profile] = this.moved(kept)
    }
    return out
  }

  /** True when there's nothing to move: callers can skip the work. */
  get empty(): boolean {
    return Object.keys(this.renamed).length === 0 && this.dropped.size === 0
  }
}
