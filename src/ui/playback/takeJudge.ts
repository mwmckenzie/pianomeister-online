import { judgeTake, type JudgeRules } from '@/core/play/judgeTake'
import { songKeys } from '@/core/play/songKeys'
import type { Take } from '@/core/play/Take'
import { takeUnits } from '@/core/play/takeUnits'

import type { LoadedSong } from './LoadedSong'

/**
 * Judges a raw take against the song as it was when the take started: by the time it's written,
 * another song may be loaded.
 */
export function takeJudge(song: LoadedSong): (take: Take, rules: JudgeRules) => Take {
  const { notes, barMap, tempoMap } = song
  const keys = songKeys(notes, barMap, tempoMap)
  return (take, rules) => judgeTake(take, keys, takeUnits(take.loop, barMap, tempoMap), rules)
}
