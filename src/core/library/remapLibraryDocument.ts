import type { LibraryDocument } from './LibraryDocument'
import type { SongRemap } from './SongRemap'

/**
 * A backup made before milestone 12 holds data on the old bundled Minuet and Invention 1: it is
 * read as the database's v11 upgrade would have moved it (SongRemap's rules).
 */
export function remapLibraryDocument(document: LibraryDocument, remap: SongRemap): LibraryDocument {
  if (remap.empty) return document
  const { practice } = document
  return {
    ...document,
    meta: remap.moved(document.meta),
    meterOverrides: Object.fromEntries(
      Object.entries(document.meterOverrides).filter(([songId]) => remap.keepsFileData(songId)),
    ),
    ...(practice === undefined
      ? {}
      : {
          practice: {
            ...practice,
            bookmarks: practice.bookmarks.map((b) => remap.bookmark(b)),
            handAssignments: practice.handAssignments.filter((a) => remap.keepsFileData(a.songId)),
            playRecords: practice.playRecords.map((r) => remap.playRecord(r)),
            // A take describes the old file's notes, as the hands do.
            ...(practice.takes === undefined
              ? {}
              : { takes: practice.takes.filter((t) => remap.keepsFileData(t.songId)) }),
            ...(practice.playlists === undefined
              ? {}
              : {
                  playlists: practice.playlists.map((p) => ({
                    ...p,
                    entries: remap.entries(p.entries),
                  })),
                }),
          },
        }),
  }
}
