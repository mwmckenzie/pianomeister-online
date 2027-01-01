import type { Lens } from '@/core/analysis/Lens'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { inPhrases } from './inPhrases'

const MEANING: Readonly<Record<Exclude<Lens, 'loudness'>, string>> = {
  attack:
    'Attack spread: how evenly your presses landed against the song. Lower means more even timing against the song.',
  release:
    'Release: when you let go of each key, against the note’s written end. Nearer “in time” means closer to the written note lengths.',
  tempo:
    'Tempo evenness: how much your tempo varied within each time through. Lower means a steadier tempo.',
  pedal:
    'Pedal changes: how often you changed the pedal each time through. Lower means fewer changes.',
  together:
    'Hands together: how alike the gap between your hands was where both play at once. Lower means a more even gap.',
  chords:
    'Chord spread: the time from a chord’s first note to its last, in one hand. Lower means its notes landed closer together.',
}

/** What a lens's figure is, and what a low one means: never that it's better (milestone 19). */
export function lensMeaning(
  lens: Lens,
  { loudness, phrases }: Pick<PassageReport, 'loudness' | 'phrases'>,
): string {
  const text =
    lens === 'loudness'
      ? `Loudness evenness: how alike the presses ${loudness.parts.length > 1 ? 'of each hand ' : ''}are in loudness. Lower means more even loudness.`
      : MEANING[lens]
  return inPhrases(text, phrases)
}
