import { defineStore } from 'pinia'
import { computed, watch } from 'vue'

import type { AnalysisRules } from '@/core/analysis/AnalysisRules'
import type { AnalysisSong } from '@/core/analysis/AnalysisSong'
import { buildAnalysisSong } from '@/core/analysis/buildAnalysisSong'
import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'
import type { Take } from '@/core/play/Take'
import { Analyses } from '@/data/Analyses'
import { Takes } from '@/data/Takes'

import { analyseSong } from '../analysis/analyseSong'
import { AnalysisWorkerClient } from '../analysis/AnalysisWorkerClient'
import { appDatabase } from './appDatabase'
import { useLibraryStore } from './libraryStore'
import { useProfileStore } from './profileStore'
import { useSettingsStore } from './settingsStore'
import { useStatsStore } from './statsStore'

/** A song with every take the analysis goes by, and what it found in each. */
export interface AnalysedSong {
  readonly song: AnalysisSong
  readonly takes: readonly { readonly take: Take; readonly analysis: TakeAnalysis }[]
}

/**
 * The practice analysis (milestone 18): worked out when it's asked for, in a worker, never while a
 * song plays, and kept beside the takes.
 */
export const useAnalysisStore = defineStore('analysis', () => {
  const takes = new Takes(appDatabase())
  const analyses = new Analyses(appDatabase())
  const worker = new AnalysisWorkerClient()
  const library = useLibraryStore()
  const profiles = useProfileStore()
  const settings = useSettingsStore()
  const stats = useStatsStore()

  const rules = computed<AnalysisRules>(() => {
    const { releaseBeat, releaseShare, releaseMin } = settings.settings.midi
    return {
      releaseBeats: releaseBeat / 100,
      releaseShare: releaseShare / 100,
      releaseMinMs: releaseMin,
    }
  })

  function idle(): Promise<void> {
    if (!stats.playbackActive) return Promise.resolve()
    return new Promise((resolve) => {
      const stop = watch(
        () => stats.playbackActive,
        (playing) => {
          if (playing) return
          stop()
          resolve()
        },
      )
    })
  }

  /** The active profile's takes of a song, analysed with the song's hands and bars as they are now. */
  async function analyse(songId: string): Promise<AnalysedSong> {
    const { song, handOf, override } = await library.openSong(songId)
    const hands = song.notes
      .map((n) => ({ right: 'R', left: 'L', none: '-' })[handOf(n) ?? 'none'])
      .join('')
    const own = await takes.judgedForSong(profiles.activeId, songId)
    const { matchWindow, keepFrom } = settings.settings.midi
    const found = await analyseSong(
      {
        idle,
        analyse: (request) => worker.analyse(request),
        stored: (ids) => analyses.get(ids),
        store: (rows) => analyses.put(rows),
      },
      own,
      { song, hands, override },
      { windowBeats: matchWindow / 100, keepFrom },
    )
    const byTake = new Map(found.map((a) => [a.takeId, a]))
    return {
      song: buildAnalysisSong(song, hands, override),
      takes: own.flatMap((take) => {
        const analysis = byTake.get(take.id)
        return analysis === undefined ? [] : [{ take, analysis }]
      }),
    }
  }

  return { rules, analyse }
})
