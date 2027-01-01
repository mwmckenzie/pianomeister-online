import { watch } from 'vue'
import { type Router, useRouter } from 'vue-router'

import { whenIdle } from '../hands/whenIdle'
import { afterFirstSongFrame } from '../quality/afterFirstSongFrame'
import { useProfileStore } from '../stores/profileStore'
import { useStatsStore } from '../stores/statsStore'
import { countLeftOver } from './countLeftOver'

/** The first page is up: on the player, and Home over it, once its song is drawn. */
async function firstPageUp(router: Router): Promise<void> {
  await router.isReady()
  const overPlayer = () => router.currentRoute.value.matched[0]?.path === '/'
  if (!overPlayer()) return
  await new Promise<void>((resolve) => {
    afterFirstSongFrame(resolve)
    // Or another page is opened before that.
    const stop = router.afterEach(() => {
      if (overPlayer()) return
      stop()
      resolve()
    })
  })
}

/**
 * Practice whose page was closed before it was counted is counted on the next visit (issue #80),
 * for each profile as it becomes the active one. After the first page is up, so nothing waits for it.
 */
export function useLateCounts(): void {
  const router = useRouter()
  const profiles = useProfileStore()
  const stats = useStatsStore()

  async function count(profileId: string): Promise<void> {
    await firstPageUp(router)
    // Only with something to count: the analysis isn't part of the app's first load.
    const store = async () => {
      const { useAnalysisStore } = await import('../stores/analysisStore')
      return useAnalysisStore()
    }
    await countLeftOver({
      songs: async () => {
        const left = await stats.songsToCount()
        if (left.length === 0) return []
        const there = new Set(await (await store()).songsWithTakes())
        return left.filter((id) => there.has(id))
      },
      idle: whenIdle,
      wanted: () => profiles.activeId === profileId,
      count: async (songId) => (await store()).countMeasured(songId),
      onFailed: (songId, e) => console.error(`[analysis] Couldn't count ${songId}:`, e),
    })
  }
  watch(
    () => profiles.activeId,
    (id) => {
      count(id).catch((e: unknown) =>
        console.error("[analysis] Couldn't look for practice still to count:", e),
      )
    },
    { immediate: true },
  )
}
