import type { SongMemory } from './SongMemory'

type Memories = Readonly<Record<string, Readonly<Record<string, SongMemory>>>>

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const isWhole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)

function parseOne(raw: unknown): SongMemory | null {
  if (!isRecord(raw)) return null
  const tempo = isWhole(raw.tempo) && raw.tempo > 0 && raw.tempo <= 200 ? raw.tempo : undefined
  const loop = raw.loop
  const range =
    isRecord(loop) &&
    isWhole(loop.startBar) &&
    isWhole(loop.endBar) &&
    loop.startBar >= 0 &&
    loop.endBar >= loop.startBar
      ? { startBar: loop.startBar, endBar: loop.endBar }
      : undefined
  if (tempo === undefined && range === undefined) return null
  return {
    ...(tempo === undefined ? {} : { tempo }),
    ...(range === undefined ? {} : { loop: range }),
  }
}

/**
 * The toggles' per-song memory as stored (profile id → song id → memory), read defensively:
 * anything malformed is dropped, never thrown, so a bad entry can't stop the player loading.
 */
export function parseSongMemories(raw: unknown): Memories {
  if (!isRecord(raw)) return {}
  const out: Record<string, Record<string, SongMemory>> = {}
  for (const [profile, songs] of Object.entries(raw)) {
    if (!isRecord(songs)) continue
    for (const [song, memory] of Object.entries(songs)) {
      const parsed = parseOne(memory)
      if (parsed === null) continue
      out[profile] ??= {}
      out[profile][song] = parsed
    }
  }
  return out
}
