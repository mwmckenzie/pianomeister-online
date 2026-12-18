import { readPlaylist } from '../playlists/readPlaylist'
import type { Bookmark } from '../practice/Bookmark'
import type { MetronomeMode } from '../practice/MetronomeMode'
import { settleBookmark } from '../practice/bookmarkNames'
import type { HandAudio } from '../practice/HandAudio'
import type { PractisedHands } from '../play/PractisedHands'
import type { SilentHands } from '../play/SilentHands'
import type { Profile } from '../profiles/Profile'
import type { PlayRecord } from '../stats/PlayRecord'
import type { Session } from '../stats/Session'
import type { PreRollMode } from '../transport/PreRollMode'
import type { PracticeData } from './PracticeData'
import { readHandRow } from './readHandRow'
import { readTakes } from './takesFile'

type Rec = Record<string, unknown>

const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const isString = (v: unknown): v is string => typeof v === 'string' && v !== ''
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isBar = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0
const HAND_AUDIO: readonly unknown[] = ['on', 'muted', 'solo'] satisfies HandAudio[]
const METRONOME_MODES: readonly unknown[] = ['off', 'preRoll', 'always'] satisfies MetronomeMode[]
const PRACTISED: readonly unknown[] = ['left', 'right', 'both'] satisfies PractisedHands[]
const SILENT: readonly unknown[] = ['none', 'left', 'right', 'both'] satisfies SilentHands[]
const PRE_ROLL_MODES: readonly unknown[] = ['muted', 'quiet'] satisfies PreRollMode[]

function list<T>(value: unknown, convert: (v: Rec) => T | null): T[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((v) => {
    const converted = isRecord(v) ? convert(v) : null
    return converted === null ? [] : [converted]
  })
}

function toProfile(v: Rec): Profile | null {
  if (!isString(v.id) || typeof v.name !== 'string' || typeof v.color !== 'string') return null
  return {
    id: v.id,
    name: v.name,
    color: v.color,
    createdAt: isNumber(v.createdAt) ? v.createdAt : 0,
  }
}

function toBookmark(v: Rec): Bookmark | null {
  const c = v.config
  if (!isString(v.id) || !isString(v.profileId) || !isString(v.songId)) return null
  if (typeof v.name !== 'string' || !isRecord(c) || !isRecord(c.loop) || !isRecord(c.handAudio))
    return null
  const { startBar, endBar } = c.loop
  if (!isBar(startBar) || !isBar(endBar) || startBar > endBar) return null
  const { right, left } = c.handAudio
  if (!HAND_AUDIO.includes(right) || !HAND_AUDIO.includes(left)) return null
  if (!isNumber(c.tempoPercent) || !isBar(c.preRollBeats)) return null
  if (c.preRollMode !== 'muted' && c.preRollMode !== 'quiet') return null
  // Backups from before `autoName` settle it the way the database upgrade does.
  return settleBookmark({
    id: v.id,
    profileId: v.profileId,
    songId: v.songId,
    name: v.name,
    ...(typeof v.autoName === 'boolean' ? { autoName: v.autoName } : {}),
    config: {
      loop: { startBar, endBar },
      // One percent up: the tempo slider goes down to one tempo step (milestone 11 Phase 1d).
      tempoPercent: Math.min(200, Math.max(1, c.tempoPercent)),
      handAudio: { right: right as HandAudio, left: left as HandAudio },
      preRollBeats: Math.min(16, c.preRollBeats),
      preRollMode: c.preRollMode,
      ...(METRONOME_MODES.includes(c.metronomeMode)
        ? { metronomeMode: c.metronomeMode as MetronomeMode }
        : {}),
    },
    createdAt: isNumber(v.createdAt) ? v.createdAt : 0,
    updatedAt: isNumber(v.updatedAt) ? v.updatedAt : 0,
  })
}

function toSession(v: Rec): Session | null {
  if (!isString(v.id) || !isString(v.profileId)) return null
  if (!isNumber(v.startedAt) || !isNumber(v.endedAt)) return null
  return { id: v.id, profileId: v.profileId, startedAt: v.startedAt, endedAt: v.endedAt }
}

function toRecord(v: Rec): PlayRecord | null {
  if (!isString(v.id) || !isString(v.profileId) || !isString(v.sessionId)) return null
  if (!isString(v.songId) || !(isString(v.bookmarkId) || v.bookmarkId === null)) return null
  if (!isNumber(v.startedAt) || !isNumber(v.playedMs) || v.playedMs < 0) return null
  return {
    id: v.id,
    profileId: v.profileId,
    sessionId: v.sessionId,
    songId: v.songId,
    bookmarkId: v.bookmarkId,
    startedAt: v.startedAt,
    playedMs: v.playedMs,
    // Backups before 1.2 counted complete passes; they count as plays (decision 70).
    plays: isBar(v.plays) ? v.plays : isBar(v.passes) ? v.passes : 0,
    // The setup it was played with (missing on older records).
    ...(isNumber(v.tempoPercent) ? { tempoPercent: v.tempoPercent } : {}),
    ...(v.loop === null ? { loop: null } : {}),
    ...(isRecord(v.loop) && isBar(v.loop.startBar) && isBar(v.loop.endBar)
      ? { loop: { startBar: v.loop.startBar, endBar: v.loop.endBar } }
      : {}),
    ...(METRONOME_MODES.includes(v.metronomeMode)
      ? { metronomeMode: v.metronomeMode as MetronomeMode }
      : {}),
    ...(isRecord(v.handAudio) &&
    HAND_AUDIO.includes(v.handAudio.right) &&
    HAND_AUDIO.includes(v.handAudio.left)
      ? {
          handAudio: {
            right: v.handAudio.right as HandAudio,
            left: v.handAudio.left as HandAudio,
          },
        }
      : {}),
    ...(isNumber(v.preRollBeats) ? { preRollBeats: v.preRollBeats } : {}),
    ...(PRE_ROLL_MODES.includes(v.preRollMode)
      ? { preRollMode: v.preRollMode as PreRollMode }
      : {}),
    ...(PRACTISED.includes(v.practising)
      ? { practising: v.practising as PractisedHands, silenced: v.silenced === true }
      : {}),
    ...(isBar(v.keptLoops) ? { keptLoops: v.keptLoops } : {}),
    ...(SILENT.includes(v.youPlay) ? { youPlay: v.youPlay as SilentHands } : {}),
    ...(typeof v.temporary === 'boolean' ? { temporary: v.temporary } : {}),
  }
}

/**
 * The profiles part of a backup (from format 1.1; 1.5 changed the hand assignments). Malformed rows are dropped, not fatal; a 1.0
 * backup (no practice data) reads as empty.
 */
export function readPracticeData(value: unknown, takesFile?: Uint8Array): PracticeData {
  const v = isRecord(value) ? value : {}
  return {
    profiles: list(v.profiles, toProfile),
    bookmarks: list(v.bookmarks, toBookmark),
    handAssignments: list(v.handAssignments, readHandRow),
    sessions: list(v.sessions, toSession),
    playRecords: list(v.playRecords, toRecord),
    playlists: list(v.playlists, (raw) => readPlaylist(raw)),
    takes: readTakes(v.takes, takesFile),
  }
}
