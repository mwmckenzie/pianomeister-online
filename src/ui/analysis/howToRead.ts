import { ENOUGH } from '@/core/analysis/ENOUGH'
import type { Lens } from '@/core/analysis/Lens'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { dayTime } from './dayTime'
import { inPhrases } from './inPhrases'

/** The block under the chart: what its figures mean, and what each part of the page is of. */
export function howToRead(
  lens: Lens,
  report: PassageReport,
  /** The headers say how much wasn't matched, and the figures are side by side. */
  isWide: boolean,
): readonly string[] {
  const { sessions, filter, phrases, loudness } = report
  const lines = [
    '± is the spread: about half of what you played is within that much of the middle one. The middle has as many below it as above, so one wild press doesn’t move it.',
  ]
  if (lens === 'loudness') {
    const [part] = loudness.parts
    const of =
      loudness.parts.length === 1 && part === null ? 'the presses' : 'the presses of one hand'
    const gap =
      loudness.parts.length > 1 ? ' The gap between melody and accompaniment doesn’t count.' : ''
    lines.push(
      `Loudness evenness: how alike ${of} are.${gap} Lower means more even loudness; a piece with louder and softer parts won’t reach 0.`,
    )
  }

  // What each part of the page is of.
  const tempo = filter.tempoPercent
  if (tempo === null) {
    lines.push(
      filter.range === 'none'
        ? 'The sections below cover this session, at every tempo.'
        : 'The sections below cover this session and the time range, at every tempo.',
    )
  } else {
    const at = `${dayTime(sessions[filter.primary]?.at ?? 0)} at ${Math.round(tempo)}%`
    const own = `The ${isWide ? 'left' : 'upper'} figure, the bar headers and the middle marks are ${at}`
    lines.push(
      filter.range === 'none'
        ? `${own}. The sections below cover this session at every tempo.`
        : `${own}; earlier times through at the same tempo are faint. The sections below cover this session and the time range at every tempo.`,
    )
  }

  const heads: string[] = []
  if (lens === 'loudness') {
    heads.push(
      loudness.parts.length > 1
        ? 'In the bar headers, R and L are the hands, then the middle press and its spread.'
        : 'In the bar headers: the middle press and its spread.',
    )
  } else if (isWide && (lens === 'attack' || lens === 'release' || lens === 'tempo')) {
    heads.push('% not matched: notes of the song with no press of yours close enough to count.')
  }
  if (lens === 'together') {
    heads.push(
      `– or “too few” means not enough to measure: fewer than ${ENOUGH.loops} times both hands played at once there.`,
    )
  } else if (lens !== 'pedal' && lens !== 'chords') {
    heads.push(
      `– means not enough to measure: fewer than ${ENOUGH.loops} loops with at least half the bar played.`,
    )
  }
  if (lens === 'pedal' && !report.pedalMarks) {
    heads.push('This song has no pedal marks to compare with.')
  }
  if (heads.length > 0) lines.push(heads.join(' '))
  return lines.map((line) => inPhrases(line, phrases))
}
