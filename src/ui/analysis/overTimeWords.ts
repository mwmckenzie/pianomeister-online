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
  /** Loop by loop, not session by session. */
  readonly byLoop: boolean
  /** The line has a gap: a new session. */
  readonly isBroken: boolean
  /** The sessions compared: the last, the one before, the best. */
  readonly last: string
  readonly before: string | null
  readonly best: string | null
  /** The two sides of a comparison. */
  readonly sides: readonly [string, string]
  /** Whether each side has a dot in the note by note view. */
  readonly isInNotes: readonly [boolean, boolean]
  /** The last session is today's. */
  readonly isToday: boolean
}

const SECONDARY = 'var(--secondary)'
const item = (text: string, form: KeyShape['form'], colour = SECONDARY, opacity = 1): KeyItem => ({
  text,
  shapes: [{ form, colour, opacity }],
})

/** Which way is better on a lens's own line. */
const BETTER: Partial<Record<Lens, string>> = {
  attack: 'Lower is better.',
  release: 'Closer to 0 is better.',
  tempo: 'Lower is steadier.',
  loudness: 'Lower is more even.',
  together: 'Lower is better.',
  chords: 'Lower is better.',
}

/** What each view over time says of itself: a sentence, its key, and which way is better. */
export function overTimeWords(
  kind: OverTimeKind,
  lens: Lens,
  report: PassageReport,
  drawn: OverTimeDrawn,
): ChartWords {
  const words = (): ChartWords => {
    switch (kind) {
      case 'line':
        return lineWords(lens, report, drawn)
      case 'best':
        return {
          what: 'Your middle loop in each session. Each row has its own scale.',
          key: [
            item(drawn.last, 'dot'),
            ...(drawn.before === null ? [] : [item(drawn.before, 'ring', C.earlier)]),
            ...(drawn.best === null
              ? []
              : [item(`best at that tempo or faster, ${drawn.best}`, 'diamond', '#fff')]),
          ],
          better: 'Further left is better.',
        }
      case 'holds':
        return {
          what: 'How close you stay to the song’s timing at each tempo.',
          key: [
            item('one loop', 'dot', SECONDARY, 0.6),
            item('the middle one', 'middle', '#fff'),
            item(`within your limit, ±${report.holds.limitMs} ms`, 'limit'),
          ],
          better:
            'Lower is better. It holds at the fastest tempo whose middle loop is within the limit.',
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
          better: 'Shorter and closer to “on time” is better.',
        }
      case 'pernote':
        return {
          what: 'How far your timing of each note spread, then and now.',
          key: [item(drawn.sides[0], 'ring', C.earlier), item(drawn.sides[1], 'dot')].filter(
            (_, i) => drawn.isInNotes[i],
          ),
          better: 'Lower is better.',
        }
      case 'holdline':
        return {
          what: 'The fastest tempo you held within your limit, week by week.',
          key: [item('over the three weeks up to then', 'line')],
          better: 'Higher is better.',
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
          what: 'Each measure from your first session to your last, the last one’s figure below.',
          key: [item('your middle loop, session by session', 'line')],
          better: 'Closer to the grey line (0) is better.',
        }
    }
  }
  const { what, key, better } = words()
  const say = (text: string) => inPhrases(text, report.phrases)
  return {
    what: say(what),
    key: key.map((k) => ({ ...k, text: say(k.text) })),
    ...(better === undefined ? {} : { better: say(better) }),
  }
}

function lineWords(lens: Lens, report: PassageReport, drawn: OverTimeDrawn): ChartWords {
  const measures = lensMeasures(lens, report)
  const isByHand = measures.length > 1
  const figure =
    lens === 'loudness'
      ? `How even ${isByHand ? 'each hand' : 'your loudness'} was in ${drawn.byLoop ? 'each loop' : 'the middle loop of each session'}`
      : drawn.byLoop
        ? `The ${lens === 'attack' ? 'spread' : 'figure'} of each loop`
        : `The ${lens === 'attack' ? 'spread' : 'figure'} of each session’s middle loop`
  const gap = drawn.isBroken && lens !== 'loudness' ? ' A gap in the line is a new session.' : ''
  const better = BETTER[lens]
  return {
    what: `${figure}, with the tempo you had set below it.${gap}`,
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
    ...(better === undefined ? {} : { better }),
  }
}
