import type { NoteColourSets } from '../color/NoteColourSets'
import type { LookFile } from '../looks/LookFile'
import type { LookOverrides } from '../looks/LookOverrides'
import type { StageFile } from '../stages/StageFile'
import type { MeterOverride } from '../timing/MeterOverride'
import type { PracticeData } from './PracticeData'
import type { SongMetaEdit } from './SongMetaEdit'

/** library.json inside a library export zip. */
export interface LibraryDocument {
  readonly format: 'pianomeister-library'
  /** "major.minor"; readers reject other major versions. */
  readonly version: string
  /** ISO timestamp. */
  readonly exportedAt: string
  readonly uploads: readonly {
    readonly songId: string
    readonly fileName: string
    readonly addedAt: number
    /** Path of the MIDI file inside the zip. */
    readonly path: string
  }[]
  /** Metadata edits for any song, bundled or uploaded, by songId. */
  readonly meta: Readonly<Record<string, SongMetaEdit>>
  readonly meterOverrides: Readonly<Record<string, MeterOverride>>
  /** From 1.1: profiles and everything that belongs to them (brief decision 75). */
  readonly practice?: PracticeData
  /**
   * From 1.3: the saved looks (never the built-ins), as a look file, so they migrate and
   * validate like an imported one (milestone 9.1).
   */
  readonly looks?: LookFile
  /** From 1.6: the note colour sets (milestone 10.6). */
  readonly noteColourSets?: NoteColourSets
  /** From 1.7: the saved stages, as a stage file (milestone 11.6). */
  readonly stages?: StageFile
  /** From 1.7: the built-in looks' overrides ("Set for all looks", milestone 11.6). */
  readonly lookOverrides?: LookOverrides
}
