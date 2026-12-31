import { Dexie, type Table } from 'dexie'

import type { Bookmark } from '@/core/practice/Bookmark'
import type { Look } from '@/core/looks/Look'
import { withFullRestCages } from '@/core/looks/withFullRestCages'
import type { Take } from '@/core/play/Take'
import type { Playlist } from '@/core/playlists/Playlist'
import { BUNDLED_REPLACEMENTS } from '@/core/library/BUNDLED_REPLACEMENTS'
import { SongRemap } from '@/core/library/SongRemap'
import { settleBookmark } from '@/core/practice/bookmarkNames'
import { migrateLookValues } from '@/core/settings/loadSettings'
import { DEFAULT_PROFILE } from '@/core/profiles/DEFAULT_PROFILE'
import type { Profile } from '@/core/profiles/Profile'
import type { Stage } from '@/core/stages/Stage'
import type { PlayRecord } from '@/core/stats/PlayRecord'
import type { Session } from '@/core/stats/Session'

import type { AppStateRow } from './AppStateRow'
import type { StoredDetection } from './StoredDetection'
import type { StoredHandAssignment } from './StoredHandAssignment'
import type { StoredAnalysis } from './StoredAnalysis'
import type { StoredMeterOverride } from './StoredMeterOverride'
import type { StoredSongMeta } from './StoredSongMeta'
import type { StoredUpload } from './StoredUpload'
import { remapBundledSongs } from './remapBundledSongs'
import { toPlainData } from './toPlainData'
import { takeUnsaved } from './unsavedWrites'

/** The first profile ("Me"); data stored before profiles existed belongs to it. */
export const DEFAULT_PROFILE_ID = DEFAULT_PROFILE.id

/** appState key set in databases created at v9 or later (nothing to migrate). */
export const NEW_DATABASE_KEY = 'newAt'

/** Before v3, the last opened song was global; from v3 it is per profile (lastOpenedKey). */
const LEGACY_LAST_SONG_ID = 'lastSongId'

/** The appState key holding a profile's last opened song and bookmark, as JSON. */
export function lastOpenedKey(profileId: string): string {
  return `lastOpened:${profileId}`
}

const SCHEMA_VERSION = 14

/** The settings version saved looks were written with before database v7 (milestone 9.1). */
const LOOKS_STORED_AT = 8

/**
 * The app's IndexedDB database. Schema changes add a new version() with an upgrade, never
 * edit an existing one.
 */
export class PianoMeisterDb extends Dexie {
  readonly uploads!: Table<StoredUpload, string>
  readonly songMeta!: Table<StoredSongMeta, string>
  readonly meterOverrides!: Table<StoredMeterOverride, string>
  readonly handAssignments!: Table<StoredHandAssignment, [string, string]>
  readonly handDetections!: Table<StoredDetection, string>
  readonly appState!: Table<AppStateRow, string>
  readonly profiles!: Table<Profile, string>
  readonly bookmarks!: Table<Bookmark, string>
  readonly sessions!: Table<Session, string>
  readonly playRecords!: Table<PlayRecord, string>
  readonly takes!: Table<Take, string>
  readonly takeAnalyses!: Table<StoredAnalysis, string>
  readonly looks!: Table<Look, string>
  readonly playlists!: Table<Playlist, string>
  readonly stages!: Table<Stage, string>

  constructor(name = 'pianomeister') {
    super(name)
    this.version(1).stores({
      uploads: 'songId, addedAt',
      songMeta: 'songId',
      meterOverrides: 'songId',
      handAssignments: '[profileId+songId], songId',
      appState: 'key',
    })
    // v2: the schema step only (same tables and indexes). Upload facts are brought up to date
    // separately, whenever they predate FACTS_VERSION (refreshStaleFacts), so a fact added
    // after a database has upgraded still reaches its uploads.
    this.version(2).stores({})
    // v3 (milestone 7): profiles, bookmarks and the play log. Hand assignments already carry a
    // profileId ('default'), so the "Me" profile gets that id and they belong to it as they
    // are; the only data move is the last opened song, which becomes per profile.
    this.version(3)
      .stores({
        profiles: 'id',
        bookmarks: 'id, [profileId+songId], songId',
        sessions: 'id, profileId, [profileId+endedAt]',
        playRecords:
          'id, [profileId+songId], [profileId+bookmarkId], [profileId+startedAt], profileId, songId',
      })
      .upgrade(async (tx) => {
        await tx.table<Profile, string>('profiles').put(DEFAULT_PROFILE)
        const appState = tx.table<AppStateRow, string>('appState')
        const last = await appState.get(LEGACY_LAST_SONG_ID)
        if (last !== undefined) {
          await appState.put({
            key: lastOpenedKey(DEFAULT_PROFILE.id),
            value: JSON.stringify({ songId: last.value, bookmarkId: null }),
          })
          await appState.delete(LEGACY_LAST_SONG_ID)
        }
      })
    // v4: bookmarks gain `autoName` (brief decision 69). Names that are the old range label
    // ("Bars 17–32") become automatic, and take the full summary their settings give.
    this.version(4)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Bookmark, string>('bookmarks')
          .toCollection()
          .modify((bookmark, ref) => {
            ref.value = settleBookmark(bookmark)
          })
      })
    // v5: a play is a start, not a complete pass (brief decision 70). Records keep what they
    // counted: `passes` becomes `plays`. Schema unchanged; nothing else is touched.
    this.version(5)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<PlayRecord & { passes?: number }, string>('playRecords')
          .toCollection()
          .modify((record) => {
            if (record.plays === undefined) {
              ;(record as { plays: number }).plays = record.passes ?? 0
            }
            delete record.passes
          })
      })
    // v6 (milestone 9.1): saved looks move here from localStorage, device-wide beside the
    // playlists to come. The settings store moves them on its first start (Looks.adopt).
    this.version(6).stores({ looks: 'id, createdAt' })
    // v7 (milestone 9.2): saved looks were stored with settings v8 values and carry no version
    // of their own, so they take the v8 → v9 settings migration here once (the black lift goes,
    // the head height becomes the white note height).
    this.version(7)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Look, string>('looks')
          .toCollection()
          .modify((look) => {
            ;(look as { values: unknown }).values = migrateLookValues(look.values, LOOKS_STORED_AT)
          })
      })
    // v8 (milestone 9.5): playlists, per profile.
    this.version(8).stores({ playlists: 'id, profileId' })
    // v9 (milestone 10.5): detected hands, per song. The profiles' channel maps stay as they are:
    // turning them into voice roles needs the files, so Library does it as songs are read.
    this.version(9).stores({ handDetections: 'songId' })
    // v10 (milestone 11.6): stages, device-wide like looks. Saved looks give up their stage
    // keys when the settings store first starts (Stages.adoptFromLooks): that needs the
    // settings on screen, which the database doesn't have.
    this.version(10).stores({ stages: 'id, createdAt' })
    // v11 (milestone 12): the bundled Minuet was replaced and Invention 1 dropped, and a song's
    // id is its file's hash: stored data moves off the old ids once (SongRemap's rules).
    this.version(11)
      .stores({})
      .upgrade(async (tx) => {
        const uploads = await tx.table<StoredUpload, string>('uploads').toCollection().primaryKeys()
        await remapBundledSongs(tx, new SongRemap(BUNDLED_REPLACEMENTS, new Set(uploads)))
      })
    // v12 (milestone 17): takes, what the player played. Their ids are their play records'.
    this.version(12).stores({ takes: 'id, [profileId+songId], songId' })
    // v13 (fix(m10)): saved looks take the settings v18 step: "Carried bars" at its old default
    // becomes the new one, in what Reset to original goes back to as well.
    this.version(13)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Look, string>('looks')
          .toCollection()
          .modify((look, ref) => {
            ref.value = {
              ...look,
              values: withFullRestCages(look.values),
              ...(look.original === undefined
                ? {}
                : { original: withFullRestCages(look.original) }),
            }
          })
      })
    // v14 (milestone 18): what the analysis worked out of takes, under their ids. Only a cache.
    // Not called `analyses`: this milestone's early builds made a table of that name at their own
    // v13, and adding it again would fail. Dexie drops that one.
    this.version(SCHEMA_VERSION).stores({ takeAnalyses: 'takeId, profileId, songId' })
    // A new database starts with the "Me" profile (brief decision 65).
    this.on('populate', (tx) => {
      void tx.table<Profile, string>('profiles').add(DEFAULT_PROFILE)
      void tx
        .table<AppStateRow, string>('appState')
        .add({ key: NEW_DATABASE_KEY, value: String(SCHEMA_VERSION) })
    })
    // What the page before this one was still writing as it went (writeAtOnce), before anything
    // is read. A write that can't be made isn't tried again.
    this.on('ready', async (db) => {
      const { writes, done } = takeUnsaved()
      for (const write of writes) {
        try {
          const table = (db as Dexie).table(write.table)
          if ('put' in write) await table.put(write.put)
          else await table.delete(write.delete)
        } catch (error) {
          console.warn(`[data] Couldn't finish an earlier write to ${write.table}:`, error)
        }
      }
      done()
    })
    // Every write on every table stores plain data, so callers can't break a write by passing
    // Vue reactive state (IndexedDB rejects proxies with a DataCloneError).
    this.use({
      stack: 'dbcore',
      name: 'plainData',
      create: (down) => ({
        ...down,
        table: (name) => {
          const table = down.table(name)
          return {
            ...table,
            mutate: (request) =>
              table.mutate(
                request.type === 'add' || request.type === 'put'
                  ? { ...request, values: request.values.map(toPlainData) }
                  : request,
              ),
          }
        },
      }),
    })
  }
}
