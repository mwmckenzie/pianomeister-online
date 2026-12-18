import { TakeJudge } from '@/core/play/TakeJudge'
import { takeUnits } from '@/core/play/takeUnits'
import type { LoopRange } from '@/core/transport/LoopRange'

import { keysOfSong } from './keysOfSong'
import type { LoadedSong } from './LoadedSong'

/**
 * Judges a take of this loop against the song as it is now, when the take starts: by the time it's
 * written, another song may be loaded.
 */
export function songTakeJudge(song: LoadedSong, loop: LoopRange | null): TakeJudge {
  const { barMap, tempoMap } = song
  return new TakeJudge(keysOfSong(song), takeUnits(loop, barMap, tempoMap))
}
