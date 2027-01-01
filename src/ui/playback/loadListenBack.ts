import { buildAnalysisSong } from '@/core/analysis/buildAnalysisSong'
import { handLetters } from '@/core/hands/handLetters'
import type { LibraryEntry } from '@/core/library/LibraryEntry'
import type { ListenBack } from '@/core/listenBack/ListenBack'
import { listenBackTo } from '@/core/listenBack/listenBackTo'
import type { TimeThrough } from '@/core/listenBack/TimeThrough'
import { Takes } from '@/data/Takes'

import { appDatabase } from '../stores/appDatabase'
import { useLibraryStore } from '../stores/libraryStore'
import { useProfileStore } from '../stores/profileStore'
import { useSettingsStore } from '../stores/settingsStore'

/**
 * A time through the analysis page lists, ready to play, with its song's entry. Null if there is no
 * such one: only the active profile's takes the analysis goes by can be listened to.
 */
export async function loadListenBack(
  songId: string,
  time: TimeThrough,
): Promise<{ readonly entry: LibraryEntry; readonly back: ListenBack } | null> {
  const take = await new Takes(appDatabase()).calibrated(
    useProfileStore().activeId,
    songId,
    time.takeId,
  )
  if (take === null) return null
  const { entry, song, handOf, override } = await useLibraryStore().openSong(songId)
  const { matchWindow, keepFrom } = useSettingsStore().settings.midi
  const back = listenBackTo(
    take,
    song,
    buildAnalysisSong(song, handLetters(song, handOf), override),
    time,
    // As the analysis page's.
    { windowBeats: matchWindow / 100, keepFrom },
  )
  return back === null ? null : { entry, back }
}
