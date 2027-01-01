import type { Lens } from '@/core/analysis/Lens'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { ANALYSIS_COLOURS as C } from './ANALYSIS_COLOURS'
import type { ChartWords } from './ChartWords'
import { inPhrases } from './inPhrases'
import type { KeyItem, KeyShape } from './KeyItem'
import { lensMeasures } from './lensMeasures'
import type { OverTimeKind } from './OverTimeKind'

/** What a view over time draws, as far as its words depend on it. */
export interface OverTimeDrawn {
  /** The line has a gap: a new session. */
  readonly isBroken: boolean
  /** The sessions compared: this one, the one before, the best. */
  readonly primary: string
  readonly before: string | null
  readonly best: string | null
  /** The two sides of a comparison. */
  readonly sides: readonly [string, string]
  /** Whether each side has a dot in the note by note view. */
  readonly isInNotes: readonly [boolean, boolean]
  /** The primary session is today's. */
  readonly isToday: boolean
}

const SECONDARY = 'var(--secondary)'
const item = (text: string, form: KeyShape['form'], colour = SECONDARY, opacity = 1): KeyItem => ({
  text,
  shapes: [{ form, colour, opacity }],
})

/** What a low figure means on a lens's own line: never that it's better (milestone 19). */
const LOW: Partial<Record<Lens, string>> = {
  attack: 'Lower means more even timing.',
  release: 'Nearer 0 means closer to the written note lengths.',
  tempo: 'Lower means a steadier tempo.',
  loudness: 'Lower means more even loudness.',
  together: 'Lower means the hands landed closer together.',
  chords: 'Lower means the notes landed closer together.',
}

/** What each view over time says of itself: a sentence, its key, and how to read it. */
export function overTimeWords(
  kind: OverTimeKind,
  lens: Lens,
  report: PassageReport,
  drawn: OverTimeDrawn,
): ChartWords {
  const tempo = `${Math.round(report.filter.tempoPercent ?? 100)}%`
  const words = (): ChartWords => {
    switch (kind) {
      case 'line':
        return lineWords(lens, report, drawn)
      case 'best':
        return {
          what: `Your middle loop in each session. The one before and your best are from all earlier sessions at ${tempo}. Each row has its own scale.`,
          key: [
            item(drawn.primary, 'dot'),
            ...(drawn.before === null ? [] : [item(drawn.before, 'ring', C.earlier)]),
            ...(drawn.best === null
              ? []
              : [item(`your best by attack spread, ${drawn.best}`, 'diamond', '#fff')]),
          ],
          note: 'Further left means a smaller figure.',
        }
      case 'holds':
        return {
          what: 'How close you stay to the song’s timing at each tempo.',
          key: [
            item('one loop (fainter: other tempos)', 'dot', SECONDARY, 0.8),
            item('the middle one', 'middle', '#fff'),
            item(`within your limit, ±${report.holds.limitMs} ms`, 'limit'),
          ],
          note: 'Lower means more even timing. It holds at the fastest tempo whose middle loop is within the limit.',
        }
      case 'period':
        return {
          what: 'Your timing in each bar, then and now.',
          key: [
            item(drawn.sides[0], 'bar', '#7d88a1'),
            item(drawn.sides[1], 'bar', '#e8ecf4'),
            item('a bar: the middle half of your presses', 'outline', C.earlier),
            item('the middle one', 'dot', '#fff'),
          ],
          note: 'Shorter means more even; nearer “on time” means closer to the song’s timing.',
        }
      case 'pernote':
        return {
          what: 'How far your timing of each note spread, then and now.',
          key: [item(drawn.sides[0], 'ring', C.earlier), item(drawn.sides[1], 'dot')].filter(
            (_, i) => drawn.isInNotes[i],
          ),
          note: 'Lower means more even timing.',
        }
      case 'holdline':
        return {
          what: 'The fastest tempo you held within your limit, week by week.',
          key: [item('over the three weeks up to then', 'line')],
          note: 'Higher means you held a faster tempo.',
        }
      case 'below':
        return {
          what: 'How many loops of each session could be measured. The others had too little played, or couldn’t be lined up with the song.',
          key: [
            item('measured', 'block'),
            ...(drawn.isToday ? [item('measured today', 'block', 'var(--primary)')] : []),
            item('not measured', 'outline', C.earlier),
          ],
        }
      case 'small':
        return {
          what: 'Each measure at this tempo, session by session in the time range, with this session’s figure below.',
          key: [item('your middle loop, session by session', 'line')],
          note: 'Nearer the grey line (0) means a smaller figure.',
        }
    }
  }
  const { what, key, note } = words()
  const say = (text: string) => inPhrases(text, report.phrases)
  return {
    what: say(what),
    key: key.map((k) => ({ ...k, text: say(k.text) })),
    ...(note === undefined ? {} : { note: say(note) }),
  }
}

function lineWords(lens: Lens, report: PassageReport, drawn: OverTimeDrawn): ChartWords {
  const measures = lensMeasures(lens, report)
  const figure =
    lens === 'loudness'
      ? `How even ${measures.length > 1 ? 'each hand' : 'your loudness'} was in each loop`
      : `The ${lens === 'attack' ? 'spread' : 'figure'} of each loop`
  const filled = report.filter.tempoPercent === null ? '' : ' Filled: at the chosen tempo.'
  const gap = drawn.isBroken ? ' A gap in the line is a new session.' : ''
  const note = LOW[lens]
  return {
    what: `${figure}, with the tempo you had set below it.${filled}${gap}`,
    key: [
      ...measures.map(({ name, colour, dash }) =>
        item(
          lens === 'attack' ? 'against the song' : name,
          dash === 'none' ? 'line' : 'dash',
          colour,
        ),
      ),
      item('tempo set', 'line', C.earlier),
    ],
    ...(note === undefined ? {} : { note }),
  }
}
