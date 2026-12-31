import { defineStore } from 'pinia'
import { computed, watch } from 'vue'

import type { AnalysisRules } from '@/core/analysis/AnalysisRules'
import type { AnalysisSong } from '@/core/analysis/AnalysisSong'
import { buildAnalysisSong } from '@/core/analysis/buildAnalysisSong'
import type { SongReport } from '@/core/analysis/SongReport'
import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'
import { practisedIn } from '@/core/play/practisedIn'
import type { Take } from '@/core/play/Take'
import { Analyses } from '@/data/Analyses'
import { sessionGapMs } from '@/core/stats/sessionGapMs'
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

  /** The active profile's takes of a song, each with its analysis as the song's hands and bars are now. */
  async function analysed(songId: string) {
    const { entry, song, handOf, override } = await library.openSong(songId)
    const hands = song.notes
      .map((n) => ({ right: 'R', left: 'L', none: '-' })[handOf(n) ?? 'none'])
      .join('')
    const own = await takes.calibratedForSong(profiles.activeId, songId)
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
    await stats.setMeasured(new Map(found.map((a) => [a.takeId, a.loops.length])))
    const byTake = new Map(found.map((a) => [a.takeId, a]))
    const pairs = own.flatMap((take) => {
      const analysis = byTake.get(take.id)
      return analysis === undefined ? [] : [{ take, analysis }]
    })
    return { song, hands, handsKnown: entry.hands.source !== 'default', override, pairs }
  }

  const counting = new Set<string>()
  /**
   * Writes into a song's play records how many of their times through could be measured (decision E:
   * a tempo played with the keyboard counts only with one). Called when a take was stored.
   */
  async function countMeasured(songId: string): Promise<void> {
    // One waiting for playback to end will find the takes stored until then too.
    if (counting.has(songId)) return
    counting.add(songId)
    await idle()
    counting.delete(songId)
    await analysed(songId)
  }

  /** Whether any time through of a song could be measured: without one, its analysis is empty. */
  async function hasMeasured(songId: string): Promise<boolean> {
    const { pairs } = await analysed(songId)
    return pairs.some((p) => p.analysis.loops.length > 0)
  }

  /** For the debug view: the analyses, with the song as the measures need it, on this thread. */
  async function analyse(songId: string): Promise<AnalysedSong> {
    const { song, hands, override, pairs } = await analysed(songId)
    return { song: buildAnalysisSong(song, hands, override), takes: pairs }
  }

  /**
   * The analysis page's figures for a song, and for one of its passages if `passage` names it:
   * all worked out in the worker, never while a song plays.
   */
  async function report(songId: string, passage: string | null): Promise<SongReport> {
    const { song, hands, handsKnown, override, pairs } = await analysed(songId)
    await idle()
    return worker.report({
      song,
      hands,
      handsKnown,
      override,
      takes: pairs.map(({ take: t }) => ({
        id: t.id,
        songId: t.songId,
        bookmarkId: t.bookmarkId,
        startedAt: t.startedAt,
        end: t.end,
        tempoPercent: t.tempoPercent,
        loop: t.loop,
        practising: practisedIn(t),
      })),
      analyses: pairs.map((p) => p.analysis),
      rules: rules.value,
      gapMs: sessionGapMs(settings.settings.appearance),
      holdLimitMs: settings.settings.midi.holdLimit,
      passage,
    })
  }

  return { rules, analyse, report, countMeasured, hasMeasured }
})
