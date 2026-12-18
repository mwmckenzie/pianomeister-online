import { barsLabel } from './barsLabel'
import { bookmarkInBrackets } from './bookmarkInBrackets'
import { handsLabel } from './handsLabel'
import type { Passage } from './Passage'

export interface PassageLabelParts {
  /** Song first, where the list isn't of one song. */
  readonly songTitle?: string
  /** The bookmark's own name, in brackets where there is room (decision F). */
  readonly bookmarkName?: string | null
  /** Only where they decide the grouping: another passage of these bars has other hands. */
  readonly hands?: boolean
}

/**
 * A passage as Home, Stats and the analysis write it (milestone 18, the display rule): the song,
 * then the bars, the bookmark's name in brackets, then the hands where they matter.
 */
export function passageLabel(
  passage: Pick<Passage, 'loop' | 'hands'>,
  { songTitle, bookmarkName, hands = false }: PassageLabelParts = {},
): string {
  const bars = barsLabel(passage.loop)
  const parts = [`${bars}${bookmarkInBrackets(bookmarkName, bars)}`]
  if (songTitle !== undefined) parts.unshift(songTitle)
  if (hands) parts.push(handsLabel(passage.hands))
  return parts.join(' · ')
}
