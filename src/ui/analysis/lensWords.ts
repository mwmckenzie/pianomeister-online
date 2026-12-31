import { ENOUGH } from '@/core/analysis/ENOUGH'
import type { Lens } from '@/core/analysis/Lens'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { ANALYSIS_COLOURS as C } from './ANALYSIS_COLOURS'
import type { ChartWords } from './ChartWords'
import { inPhrases } from './inPhrases'
import type { KeyItem, KeyShape } from './KeyItem'
import type { LoudnessView } from './LoudnessView'
import { partLook } from './partLook'
import { sessionName } from './sessionName'

const FAINT = 0.42
const white = (form: KeyShape['form']): KeyShape => ({ form, colour: '#fff' })
const early = (text: string): KeyItem => ({ shapes: [{ form: 'dot', colour: C.early }], text })
const late = (text: string): KeyItem => ({ shapes: [{ form: 'dot', colour: C.late }], text })
const middle = (text: string): KeyItem => ({ shapes: [white('middle')], text })

/** What the chart under the notes says of itself, by lens. Only marks that are drawn get a key. */
export function lensWords(
  lens: Lens,
  report: PassageReport,
  view: LoudnessView,
  /** Marks beyond the scale are drawn. */
  isOff: boolean,
  /** Notes are drawn as outlines: too few presses for a figure. */
  isOutlined: boolean,
): ChartWords {
  const { sessions, presses, loudness, kept, phrases } = report
  const before = `faint: before ${sessionName(sessions[sessions.length - 1]?.at ?? 0, sessions)}`
  const faint = (shapes: readonly KeyShape[]): readonly KeyItem[] =>
    presses.recent.includes(0)
      ? [{ shapes: shapes.map((s) => ({ ...s, opacity: FAINT })), text: before }]
      : []
  const off: readonly KeyItem[] = isOff
    ? [
        {
          shapes: [{ form: lens === 'loudness' ? 'arrowDown' : 'arrow', colour: C.earlier }],
          text: 'too far off for this scale',
        },
      ]
    : []
  const timing = faint([
    { form: 'dot', colour: C.early },
    { form: 'dot', colour: C.late },
  ])
  const looks = loudness.parts.map(partLook)
  const words = (): ChartWords => {
    switch (lens) {
      case 'attack':
        return {
          what: 'When you pressed each key, against the song at the tempo you set.',
          key: [
            early('early'),
            late('late'),
            ...timing,
            middle('that note’s middle press'),
            ...off,
          ],
          better: 'Closer to “on time” is better.',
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
            { shapes: [{ form: 'dot', colour: '#9aa5bd' }], text: 'in time' },
            late('held over'),
            ...timing,
            {
              shapes: [{ form: 'block', colour: '#fff', opacity: 0.14 }],
              text: 'counts as in time',
            },
            middle('that note’s middle release'),
            ...off,
          ],
          better: 'Inside the grey band is best.',
        }
      case 'tempo':
        return {
          what: 'Your speed from beat to beat. 100% is the tempo you set.',
          key: [
            {
              shapes: [{ form: 'line', colour: 'var(--secondary)', opacity: 0.35 }],
              text: 'one loop',
            },
            {
              shapes: [{ form: 'line', colour: 'var(--secondary)' }],
              text: 'the middle of all loops',
            },
          ],
          better: 'A flatter line is steadier.',
        }
      case 'pedal':
        return {
          what: 'When the pedal was down. Each row is one loop, the newest on top.',
          key: [
            {
              shapes: [{ form: 'bar', colour: 'var(--secondary)', opacity: 0.38 }],
              text: 'pedal down',
            },
            { shapes: [white('dot')], text: 'where it came up' },
          ],
        }
      case 'together':
        return {
          what: 'Where both hands play at once: how long after the right hand the left one lands.',
          key: [
            early('left hand first'),
            late('right hand first'),
            middle('the middle one there'),
            ...off,
          ],
          better: 'Closer to “together” is better.',
        }
      case 'chords':
        return {
          what: 'How far apart the notes of your most played chord went down. Each row is one loop.',
          key: [
            {
              shapes: [0.45, 1].map((opacity) => ({
                form: 'dot' as const,
                colour: 'var(--secondary)',
                opacity,
              })),
              text: 'the chord’s notes, low to high: one shade each',
            },
          ],
          better: 'A shorter row is better.',
        }
      case 'loudness': {
        const lines = looks.map(({ colour, dash }): KeyShape => ({
          form: dash === 'none' ? 'line' : 'dash',
          colour,
        }))
        const byHand = looks.length > 1 ? ', hand by hand' : ''
        if (view === 'every') {
          const dots = looks.map(({ colour, diamond }): KeyShape => ({
            form: diamond ? 'diamond' : 'dot',
            colour,
          }))
          return {
            what: 'How hard you pressed each key, from 1 to 127.',
            key: [
              ...looks.map((l, i) => ({ shapes: dots.slice(i, i + 1), text: l.name })),
              ...faint(dots),
              ...off,
            ],
          }
        }
        if (view === 'each') {
          return {
            what: `How loud each bar was in each loop: the middle press of the bar${byHand}.`,
            key: [
              ...looks.map((l, i) => ({ shapes: lines.slice(i, i + 1), text: l.name })),
              ...faint(lines),
            ],
            better: 'Lines close together: you play it alike each time.',
          }
        }
        return {
          what: `How loud each bar usually is${byHand}, in ${kept === 1 ? 'the one loop' : `all ${kept} loops`}.`,
          key: [
            ...looks.map((l, i) => ({
              shapes: lines.slice(i, i + 1),
              text: `${l.name}, middle press`,
            })),
            {
              shapes: looks.map(({ colour }) => ({ form: 'block', colour, opacity: 0.32 })),
              text: 'the middle half of the presses',
            },
          ],
          better: 'A narrower band is more even.',
        }
      }
    }
  }
  const { what, key, better } = words()
  const outlined: readonly KeyItem[] = isOutlined
    ? [
        {
          shapes: [{ form: 'note', colour: C.outline }],
          text: `a note with fewer than ${ENOUGH.notePresses} matched presses`,
        },
      ]
    : []
  return {
    what: inPhrases(what, phrases),
    key: [...key, ...outlined].map((k) => ({ ...k, text: inPhrases(k.text, phrases) })),
    ...(better === undefined ? {} : { better }),
  }
}
