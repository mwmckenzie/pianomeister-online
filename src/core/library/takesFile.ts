import type { Take, TakeAnchor } from '../play/Take'
import { unpackTakeInput } from '../play/unpackTakeInput'
import type { PractisedHands } from '../play/PractisedHands'
import type { SilentHands } from '../play/SilentHands'
import type { TakeLoop } from '../play/TakeLoop'

/** The takes' bytes in a backup, one after another (from format 1.8, milestone 17). */
export const TAKES_FILE = 'takes.bin'

/** Where a take's bytes are in TAKES_FILE: from, length. */
type Slice = readonly [from: number, length: number]

/** A take as library.json has it: its bytes are in TAKES_FILE. */
export interface TakeRow extends Omit<Take, 'hands' | 'input'> {
  readonly hands: Slice
  readonly input: Slice
}

/** A backup's takes: rows for library.json and the bytes beside it, far smaller than as text. */
export function writeTakes(takes: readonly Take[]): {
  readonly rows: readonly TakeRow[]
  readonly bytes: Uint8Array
} {
  const total = takes.reduce((sum, t) => sum + t.hands.length + t.input.length, 0)
  const bytes = new Uint8Array(total)
  let at = 0
  const add = (part: Uint8Array): Slice => {
    const from = at
    bytes.set(part, from)
    at += part.length
    return [from, part.length]
  }
  const rows = takes.map((take) => ({
    ...take,
    hands: add(take.hands),
    input: add(take.input),
  }))
  return { rows, bytes }
}

type Rec = Record<string, unknown>
const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isString = (v: unknown): v is string => typeof v === 'string' && v !== ''
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0
const REASONS: readonly unknown[] = [
  'start',
  'wrap',
  'seek',
  'tempo',
] satisfies TakeAnchor['reason'][]
const SILENT: readonly unknown[] = ['none', 'left', 'right', 'both'] satisfies SilentHands[]
const PRACTISED: readonly unknown[] = ['left', 'right', 'both'] satisfies PractisedHands[]

/** The takes of a backup; a malformed one is left out, not fatal. */
export function readTakes(rows: unknown, bytes: Uint8Array | undefined): Take[] {
  if (!Array.isArray(rows) || bytes === undefined) return []
  return rows.flatMap((row) => {
    const take = isRecord(row) ? toTake(row, bytes) : null
    return take === null ? [] : [take]
  })
}

function toTake(v: Rec, bytes: Uint8Array): Take | null {
  if (!isString(v.id) || !isString(v.profileId) || !isString(v.songId)) return null
  if (!(isString(v.bookmarkId) || v.bookmarkId === null)) return null
  // Milestone 18 says which hands were practised, milestone 17 which were silent.
  if (v.practising !== undefined ? !PRACTISED.includes(v.practising) : !SILENT.includes(v.youPlay))
    return null
  const loops = Array.isArray(v.loops) ? v.loops.map(toLoop) : null
  if (loops?.includes(null) === true) return null
  if (!isNumber(v.startedAt) || !isNumber(v.tempoPercent) || !isNumber(v.inputOffsetMs)) return null
  if (!isCount(v.end)) return null
  const loop = isRecord(v.loop) ? v.loop : null
  if (loop !== null && !(isCount(loop.startBar) && isCount(loop.endBar))) return null
  const anchors = Array.isArray(v.anchors) ? v.anchors.map(toAnchor) : []
  if (anchors.length === 0 || anchors.includes(null)) return null
  const hands = slice(v.hands, bytes)
  const input = slice(v.input, bytes)
  if (hands === null || input === null) return null
  let noteCount: number
  try {
    noteCount = unpackTakeInput(input).notes.length
  } catch {
    return null
  }
  return {
    id: v.id,
    profileId: v.profileId,
    songId: v.songId,
    bookmarkId: v.bookmarkId,
    startedAt: v.startedAt,
    ...(v.practising !== undefined
      ? { practising: v.practising as PractisedHands }
      : { youPlay: v.youPlay as SilentHands }),
    tempoPercent: v.tempoPercent,
    loop:
      loop === null ? null : { startBar: loop.startBar as number, endBar: loop.endBar as number },
    hands,
    inputOffsetMs: v.inputOffsetMs,
    anchors: anchors as TakeAnchor[],
    end: v.end,
    noteCount,
    input,
    ...(loops !== null ? { loops: loops as TakeLoop[] } : {}),
    ...(v.everyLoop === true ? { everyLoop: true as const } : {}),
  }
}

function toLoop(v: unknown): TakeLoop | null {
  if (!isRecord(v) || !isCount(v.startBar) || !isCount(v.endBar) || !isCount(v.pass)) return null
  if (!isCount(v.at) || !isCount(v.matched) || !isCount(v.total) || typeof v.kept !== 'boolean') {
    return null
  }
  const { startBar, endBar, pass, at, matched, total, kept } = v
  return { startBar, endBar, pass, at, matched, total, kept }
}

function toAnchor(v: unknown): TakeAnchor | null {
  if (!isRecord(v) || !isCount(v.at) || !isNumber(v.songSec)) return null
  if (!isNumber(v.rate) || v.rate <= 0 || !REASONS.includes(v.reason)) return null
  return {
    at: v.at,
    songSec: v.songSec,
    rate: v.rate,
    reason: v.reason as TakeAnchor['reason'],
    countInEnd: isNumber(v.countInEnd) ? v.countInEnd : null,
  }
}

function slice(v: unknown, bytes: Uint8Array): Uint8Array | null {
  if (!Array.isArray(v)) return null
  const [from, length] = v as unknown[]
  if (!isCount(from) || !isCount(length) || from + length > bytes.length) return null
  return bytes.slice(from, from + length)
}
