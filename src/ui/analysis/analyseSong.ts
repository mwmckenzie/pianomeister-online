import { analysisKey } from '@/core/analysis/analysisKey'
import type { AnalysisOptions } from '@/core/analysis/analyseTake'
import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'
import type { Take } from '@/core/play/Take'
import type { Song } from '@/core/song/Song'
import type { MeterOverride } from '@/core/timing/MeterOverride'
import type { StoredAnalysis } from '@/data/StoredAnalysis'

import type { AnalysisRequest } from './AnalysisRequest'

/** Takes per request: small enough to stop soon when playback starts. */
const BATCH = 20

export interface AnalysisHost {
  /** Resolves when no song is playing: nothing is analysed during playback. */
  idle(): Promise<void>
  analyse(request: AnalysisRequest): Promise<readonly TakeAnalysis[]>
  stored(takeIds: readonly string[]): Promise<readonly (StoredAnalysis | undefined)[]>
  store(analyses: readonly StoredAnalysis[]): Promise<void>
}

/**
 * The analysis of each of a song's takes, in their order (milestone 18): what's stored where it
 * still holds, and the rest worked out and stored.
 */
export async function analyseSong(
  host: AnalysisHost,
  takes: readonly Take[],
  context: { readonly song: Song; readonly hands: string; readonly override: MeterOverride | null },
  options: AnalysisOptions,
): Promise<readonly TakeAnalysis[]> {
  const stored = await host.stored(takes.map((t) => t.id))
  const keys = takes.map((take) => analysisKey(take, context, options))
  const found = new Map<string, TakeAnalysis>()
  const missing: Take[] = []
  const keyOf = new Map<string, string>()
  takes.forEach((take, i) => {
    const key = keys[i] as string
    const row = stored[i]
    keyOf.set(take.id, key)
    if (row?.key === key)
      found.set(take.id, { takeId: take.id, times: row.times, loops: row.loops })
    else missing.push(take)
  })
  for (let from = 0; from < missing.length; from += BATCH) {
    const batch = missing.slice(from, from + BATCH)
    await host.idle()
    const analyses = await host.analyse({ ...context, takes: batch, options })
    const rows = batch.flatMap((take, i): StoredAnalysis[] => {
      const analysis = analyses[i]
      if (analysis === undefined) return []
      found.set(take.id, analysis)
      const { profileId, songId } = take
      return [{ ...analysis, profileId, songId, key: keyOf.get(take.id) as string }]
    })
    await host.store(rows)
  }
  return takes.flatMap((take) => found.get(take.id) ?? [])
}
