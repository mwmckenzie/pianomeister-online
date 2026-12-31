import { ENOUGH } from '@/core/analysis/ENOUGH'
import type { Lens } from '@/core/analysis/Lens'
import type { PassageReport } from '@/core/analysis/PassageReport'
import { REPORT } from '@/core/analysis/REPORT'

import { inPhrases } from './inPhrases'
import type { LoudnessView } from './LoudnessView'
import { sessionName } from './sessionName'

/** The block under the chart: what its figures mean, and which loops they are of. */
export function howToRead(
  lens: Lens,
  report: PassageReport,
  view: LoudnessView,
  /** The headers say how much wasn't matched. */
  isWide: boolean,
): readonly string[] {
  const { sessions, compare, kept, phrases, loudness } = report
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
      `Loudness evenness: how alike ${of} are.${gap} Lower is more even; a piece with louder and softer parts won’t reach 0.`,
    )
  }

  // Which loops each part is of: the headline's one session isn't all there is.
  const all = kept === 1 ? 'the one loop' : `all ${kept} loops`
  const headline = compare.last === null ? undefined : sessions[compare.last]
  const isAll = lens === 'loudness' && view === 'typical'
  const some = !isAll && kept > REPORT.dotLoops && !phrases
  const rest = some
    ? `the bar headers cover ${all}, the chart the last ${REPORT.dotLoops} through each bar`
    : `the chart and the bar headers cover ${all}`
  lines.push(
    headline === undefined
      ? `${rest.charAt(0).toUpperCase()}${rest.slice(1)}.`
      : headline.kept === kept && !some
        ? `The headline, the chart and the bar headers cover ${all}.`
        : `The headline is ${sessionName(headline.at, sessions)} only; ${rest}.`,
  )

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
