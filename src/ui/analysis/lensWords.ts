import { ENOUGH } from '@/core/analysis/ENOUGH'
import type { Lens } from '@/core/analysis/Lens'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { ANALYSIS_COLOURS as C } from './ANALYSIS_COLOURS'
import type { ChartWords } from './ChartWords'
import { inPhrases } from './inPhrases'
import type { KeyItem, KeyShape } from './KeyItem'
import type { LoudnessView } from './LoudnessView'
import { partLook } from './partLook'

const FAINT = 0.42
const SECONDARY = 'var(--secondary)'
const early = (text: string): KeyItem => ({ shapes: [{ form: 'dot', colour: C.early }], text })
const late = (text: string): KeyItem => ({ shapes: [{ form: 'dot', colour: C.late }], text })
const faint = (...shapes: readonly KeyShape[]): KeyItem => ({
  shapes: shapes.map((s) => ({ ...s, opacity: FAINT })),
  text: 'faint: earlier at this tempo',
})
const FAINT_TIMING = faint({ form: 'dot', colour: C.early }, { form: 'dot', colour: C.late })
const off = (form: 'arrow' | 'arrowDown'): KeyItem => ({
  shapes: [{ form, colour: C.earlier }],
  text: 'too far off for this scale',
})
const OUTLINED: KeyItem = {
  shapes: [{ form: 'note', colour: C.outline }],
  text: `a note with fewer than ${ENOUGH.notePresses} matched presses`,
}

/**
 * What the chart under the notes says of itself, by lens. The key has every mark the lens can
 * draw, whether or not there is one now: were it to come and go, what's below it would move.
 */
export function lensWords(
  lens: Lens,
  { loudness, phrases }: Pick<PassageReport, 'loudness' | 'phrases'>,
  view: LoudnessView,
): ChartWords {
  const looks = loudness.parts.map(partLook)
  /** The middle marks: in each hand's colour where the hands are known. */
  const middles = (what: string): readonly KeyItem[] =>
    loudness.parts.includes(null)
      ? [{ shapes: [{ form: 'middle', colour: '#fff' }], text: `a note’s middle ${what}` }]
      : looks.map(({ name, colour }, i) => ({
          shapes: [{ form: 'middle', colour }],
          text: i === looks.length - 1 ? `${name}: a note’s middle ${what}` : name,
        }))
  const line = (text: string, opacity = 1): KeyItem => ({
    shapes: [{ form: 'line', colour: SECONDARY, opacity }],
    text,
  })
  const words = (): ChartWords => {
    switch (lens) {
      case 'attack':
        return {
          what: 'When you pressed each key, against the song at the tempo you set.',
          key: [
            early('early'),
            late('late'),
            FAINT_TIMING,
            ...middles('press'),
            OUTLINED,
            off('arrow'),
          ],
          note: 'Nearer “on time” means closer to the song’s timing.',
        }
      case 'release':
        return {
          what: 'When you let each key go, against the note’s written end.',
          key: [
            early('early'),
            {
              shapes: [{ form: 'ring', colour: C.early }],
              text: 'early, but the pedal held the sound',
            },
            { shapes: [{ form: 'dot', colour: C.inTime }], text: 'in time' },
            late('held over'),
            FAINT_TIMING,
            {
              shapes: [{ form: 'block', colour: '#fff', opacity: 0.14 }],
              text: 'counts as in time',
            },
            ...middles('release'),
            OUTLINED,
            off('arrow'),
          ],
          note: 'Nearer “in time” means closer to the written note lengths.',
        }
      case 'tempo':
        return {
          what: 'Your speed from beat to beat. 100% is the tempo you set.',
          key: [
            line('one time through, this session', 0.5),
            line('fainter: earlier at this tempo', 0.2),
            line('this session’s middle'),
            { shapes: [{ form: 'dash', colour: C.earlier }], text: 'the earlier middle' },
          ],
          note: 'Flat on 100% means you held the tempo you set.',
        }
      case 'pedal':
        return {
          what: 'When the pedal was down. Each row is one time through: this session first, the newest on top.',
          key: [
            { shapes: [{ form: 'bar', colour: SECONDARY, opacity: 0.38 }], text: 'pedal down' },
            { shapes: [{ form: 'dot', colour: '#fff' }], text: 'where it came up' },
            {
              shapes: [{ form: 'bar', colour: SECONDARY, opacity: 0.16 }],
              text: 'fainter: earlier at this tempo',
            },
          ],
          note: 'Where the dots line up, you changed the pedal at the same place each time.',
        }
      case 'together':
        return {
          what: 'Where both hands play at once: how long after the right hand the left one lands.',
          key: [
            early('left hand first'),
            late('right hand first'),
            FAINT_TIMING,
            { shapes: [{ form: 'middle', colour: '#fff' }], text: 'the middle one there' },
            off('arrow'),
          ],
          note: 'Nearer “together” means the hands landed closer together.',
        }
      case 'chords':
        return {
          what: 'How far apart the notes of your most played chord went down. Each row is one time through.',
          key: [
            {
              shapes: [0.45, 1].map((opacity) => ({ form: 'dot', colour: SECONDARY, opacity })),
              text: 'the chord’s notes, low to high: one shade each',
            },
            {
              shapes: [{ form: 'dot', colour: SECONDARY, opacity: 0.3 }],
              text: 'fainter: earlier at this tempo',
            },
          ],
          note: 'A shorter row means the notes landed closer together.',
        }
      case 'loudness': {
        const byHand = looks.length > 1 ? ', hand by hand' : ''
        const lines = looks.map(({ colour, dash }): KeyShape => ({
          form: dash === 'none' ? 'line' : 'dash',
          colour,
        }))
        const dots = looks.map(({ colour, diamond }): KeyShape => ({
          form: diamond ? 'diamond' : 'dot',
          colour,
        }))
        const named = (shapes: readonly KeyShape[], after = ''): readonly KeyItem[] =>
          looks.map(({ name }, i) => ({ shapes: shapes.slice(i, i + 1), text: `${name}${after}` }))
        if (view === 'every') {
          return {
            what: 'How hard you pressed each key, from 1 to 127.',
            key: [...named(dots), faint(...dots), OUTLINED, off('arrowDown')],
            note: 'Marks close together mean you pressed that key alike each time.',
          }
        }
        if (view === 'each') {
          return {
            what: `How loud each bar was each time through: the middle press of the bar${byHand}.`,
            key: [...named(lines), faint(...lines), OUTLINED],
            note: 'Lines close together mean you played it alike each time.',
          }
        }
        return {
          what: `How loud each bar usually is${byHand}.`,
          key: [
            ...named(lines, ', middle press'),
            {
              shapes: looks.map(({ colour }) => ({ form: 'block', colour, opacity: 0.32 })),
              text: 'the middle half of this session’s presses',
            },
            faint(...lines),
            OUTLINED,
          ],
          note: 'A narrower band means more even loudness.',
        }
      }
    }
  }
  const { what, key, note } = words()
  return {
    what: inPhrases(what, phrases),
    key: key.map((k) => ({ ...k, text: inPhrases(k.text, phrases) })),
    ...(note === undefined ? {} : { note }),
  }
}
