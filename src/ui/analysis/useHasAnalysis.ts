import { computed, type Ref, watch } from 'vue'

import { useLibraryStore } from '../stores/libraryStore'
import { useProfileStore } from '../stores/profileStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useStatsStore } from '../stores/statsStore'

/**
 * Whether a song has an analysis to open (milestone 19): at least one passage with measured loops.
 * The one rule for every way into the analysis page: without one there is no entry at all.
 * Asked again when an import changes the library, or the settings what is measured; a take just
 * played updates it by itself.
 */
export function useHasAnalysis(
  songId: () => string | null,
  /** In the player: nothing is worked out while a song plays. */
  options: { readonly whenIdle?: boolean } = {},
): Readonly<Ref<boolean>> {
  const library = useLibraryStore()
  const profiles = useProfileStore()
  const settings = useSettingsStore()
  const stats = useStatsStore()
  /** A removed song's practice stays in Stats, but its notes are gone. */
  const there = (id: string) => !library.loaded || library.entries.some((e) => e.songId === id)

  async function ask(id: string): Promise<void> {
    if (!there(id)) return
    const profileId = profiles.activeId
    if ((await stats.countTakes(id)) === 0) return stats.setMeasured(profileId, id, new Map())
    // Only now: most songs have no takes, and the analysis isn't part of the app's first load.
    const { useAnalysisStore } = await import('../stores/analysisStore')
    const analysis = useAnalysisStore()
    await (options.whenIdle === true ? analysis.countMeasured(id) : analysis.measure(id))
  }
  watch(
    [
      songId,
      () => profiles.activeId,
      () => library.entries,
      () => settings.settings.midi.matchWindow,
      () => settings.settings.midi.keepFrom,
    ],
    ([id]) => {
      if (id === null) return
      ask(id).catch((e: unknown) =>
        console.error("[analysis] Couldn't tell whether a song was measured:", e),
      )
    },
    { immediate: true },
  )
  return computed(() => {
    const id = songId()
    return id !== null && there(id) && stats.hasMeasured(id)
  })
}
