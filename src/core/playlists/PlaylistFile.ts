import type { LookFile } from '../looks/LookFile'
import type { PlaylistFileEntry } from './PlaylistFileEntry'
import type { StageFile } from '../stages/StageFile'

/**
 * A `.pmplaylist.json` file (milestone 9.5): one playlist or many, with the saved looks they use
 * (built-in looks resolve by id anywhere), so an import can bring them along.
 */
export interface PlaylistFile {
  readonly format: 'pianomeister-playlist'
  readonly version: number
  readonly playlists: readonly PlaylistFileEntry[]
  readonly looks?: LookFile
  /** The stages the playlists use (file version 2, milestone 11.6). */
  readonly stages?: StageFile
}
