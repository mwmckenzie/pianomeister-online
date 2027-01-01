<script setup lang="ts">
import { computed } from 'vue'

import type { BarFigures } from '@/core/analysis/BarFigures'
import type { Lens } from '@/core/analysis/Lens'
import type { NoteFigures } from '@/core/analysis/NoteFigures'
import type { PassageReport } from '@/core/analysis/PassageReport'
import { quantile } from '@/core/analysis/quantile'
import type { ReportNote } from '@/core/analysis/ReportNote'
import { ENOUGH } from '@/core/analysis/ENOUGH'
import { REPORT } from '@/core/analysis/REPORT'

import { ANALYSIS_COLOURS as C } from './ANALYSIS_COLOURS'
import { divergeColour } from './divergeColour'
import ChartKey from './ChartKey.vue'
import { fitTexts } from './fitTexts'
import { inPhrases } from './inPhrases'
import { lensWords } from './lensWords'
import { loudnessRange } from './loudnessRange'
import type { LoudnessView } from './LoudnessView'
import { mixColour } from './mixColour'
import { partLook } from './partLook'
import { signedMs } from './signedMs'
import { textWidth } from './textWidth'
import { timingLabel } from './timingLabel'
import { timingRange } from './timingRange'
import { useMenuColours } from './useMenuColours'

/**
 * A passage's bars and notes, coloured by a lens, with the presses under them (milestone 18,
 * round 1's mockups): notes as a small piano roll, each bar's figures above it, and one dot a press
 * below, with what the chart says in words around it. Long passages scroll sideways: a beat never
 * gets narrower than a dot needs. The primary session's marks are bright, the comparison's faint; a
 * tab is as tall whatever is drawn, so that the filters under it stay where they are (milestone 19).
 */
const props = defineProps<{
  readonly report: PassageReport
  readonly lens: Lens
  readonly width: number
  readonly phone: boolean
  /** What the loudness chart shows. */
  readonly loudnessView: LoudnessView
}>()

/** No tempo with enough to measure: the notes, axes and key stay, without marks. */
const isEmpty = computed(() => props.report.filter.tempoPercent === null)

// Wide enough for a signed label: "−400 ms".
const menu = useMenuColours()
/** A measure's own colour, from dark to light: the menu's Secondary. */
const shade = (t: number) =>
  t < 0.5
    ? mixColour('#0a0f1e', menu.value.secondary, 0.35 + t * 1.3)
    : mixColour(menu.value.secondary, '#ffffff', (t - 0.5) * 1.1)
const L = computed(() => (props.phone ? 46 : 58))
const beats = computed(() => props.report.bars.reduce((n, b) => n + b.beats, 0))
const minBeat = computed(() => (props.phone ? 28 : 34))
const svgWidth = computed(() => Math.max(props.width, L.value + 16 + beats.value * minBeat.value))
const W = computed(() => svgWidth.value - L.value - 12)
const x = (beat: number) => L.value + 4 + (beat / beats.value) * W.value
const barWidth = (b: { beats: number }) => (b.beats / beats.value) * W.value

const byNote = computed(
  () => new Map<number, NoteFigures>(props.report.noteFigures.map((f) => [f.note, f])),
)
const byBar = computed(
  () =>
    new Map<number, BarFigures>(
      props.report.barFigures.filter((b) => b.hand === null).map((b) => [b.bar, b]),
    ),
)
const notes = computed(() => props.report.notes)
const pitches = computed(() => [...new Set(notes.value.map((n) => n.midi))].sort((a, b) => b - a))
const ROW = computed(() => Math.max(4, Math.min(13, 130 / Math.max(1, pitches.value.length))))
const rollH = computed(() => pitches.value.length * ROW.value)
const y = (midi: number) => pitches.value.indexOf(midi) * ROW.value
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const noteName = (m: number) => `${NAMES[m % 12]}${Math.floor(m / 12) - 1}`
/** Every pitch when they fit, else the ends and the Cs that are clear of them. */
const labelled = computed(() => {
  const all = pitches.value
  if (all.length <= 10) return all
  const kept = [all[0] as number, all[all.length - 1] as number]
  for (const midi of all) {
    if (midi % 12 !== 0) continue
    if (kept.every((k) => Math.abs(y(k) - y(midi)) >= LABEL_H)) kept.push(midi)
  }
  return kept
})
/** A label's line, px. */
const LABEL_H = 13

const loudness = computed(() => props.report.loudness)
const partOf = (hand: ReportNote['hand']) =>
  loudness.value.parts.find((part) => part === null || part === hand) ?? null
const lookOf = (hand: ReportNote['hand']) => partLook(partOf(hand))

const loudRange = computed(() => {
  const values = props.report.noteFigures.flatMap((f) => (f.loudness ? [f.loudness.middle] : []))
  return values.length === 0 ? [60, 110] : [Math.min(...values), Math.max(...values)]
})

function fill(note: ReportNote): string {
  const f = byNote.value.get(note.index)
  switch (props.lens) {
    case 'tempo':
    case 'pedal':
      return C.neutral
    case 'together':
      if (note.hand === 'right') return C.neutral
      return f?.together ? divergeColour(f.together.middle, 60) : C.faint
    case 'chords':
      return f?.inChord ? menu.value.secondary : C.faint
    case 'loudness': {
      if (!f?.loudness) return 'transparent'
      const [lo, hi] = loudRange.value as [number, number]
      const loud = (f.loudness.middle - lo) / Math.max(1, hi - lo)
      const look = lookOf(note.hand)
      // The hand's colour, dim to full; neutral where the hands aren't told apart.
      return look.letter === ''
        ? mixColour('#3a4252', '#ffffff', loud)
        : mixColour('#1a2030', look.colour, 0.25 + 0.75 * loud)
    }
    case 'release':
      if (!f?.release) return 'transparent'
      return Math.abs(f.release.middle) <= note.bandMs
        ? C.middle
        : divergeColour(f.release.middle, 300)
    case 'attack':
      return f?.attack ? divergeColour(f.attack.middle, 80) : 'transparent'
  }
  return C.neutral
}

// The panel under the notes.
const PH = computed(() => (props.phone ? 150 : 190))
/** The least a chart of early and late shows to either side, ms; 0 for a lens without one. */
const least = computed(
  () => ({ attack: 200, release: 400, together: 80 })[props.lens as string] ?? 0,
)
const timings = computed((): readonly number[] => {
  const { presses, together } = props.report
  if (props.lens === 'attack') return presses.attack
  if (props.lens === 'release') return presses.release.filter((v) => v !== null)
  return props.lens === 'together' ? together.ms : []
})
const range = computed(() => timingRange(timings.value, least.value))
const isOff = (v: number) => v < range.value.lo || v > range.value.hi
const top = computed(() => rollH.value + 34)
const py = (v: number) => {
  const { lo, hi } = range.value
  return top.value + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * PH.value
}
const every = computed(() => props.loudnessView === 'every')
/** The loudness scale fits what is drawn; of the single presses, most. */
const vRange = computed(() => {
  if (every.value) return loudnessRange(props.report.presses.velocity, true)
  const { typical, before, loops } = loudness.value
  return loudnessRange(
    props.loudnessView === 'typical'
      ? [...typical.flatMap((t) => [t.low, t.high]), ...before.map((t) => t.middle)]
      : loops.flatMap((l) => l.bars.map((b) => b.middle)),
  )
})
const vy = (v: number) => {
  const { lo, hi } = vRange.value
  return top.value + PH.value - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * PH.value
}
/** The tempo's scale, in tens of a percent: to the lines, but for the few wildest beats. */
const tempoRange = computed(() => {
  const beats = props.report.tempo.loops.flatMap((l) => l.percent)
  const lo = Math.min(75, ...(beats.length > 0 ? [quantile(beats, 0.02)] : []))
  const hi = Math.max(125, ...(beats.length > 0 ? [quantile(beats, 0.98)] : []))
  const step = hi - lo > 70 ? 20 : 10
  const from = Math.floor((lo + 5) / step) * step
  const ticks = Array.from({ length: Math.ceil((hi - from) / step) }, (_, i) => from + i * step)
  return { lo, hi, ticks: ticks.filter((t) => t >= lo) }
})
const ty = (v: number) => {
  const { lo, hi } = tempoRange.value
  return top.value + PH.value - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * PH.value
}
const jitter = (i: number) => ((i * 7) % 5) - 2
const noteOf = computed(() => new Map(notes.value.map((n) => [n.index, n])))

interface Dot {
  readonly x: number
  readonly y: number
  readonly colour: string
  readonly hollow: boolean
  /** Of the primary session: bright. */
  readonly primary: boolean
  /** Beyond the chart: −1 above it (early), 1 below. */
  readonly off: -1 | 0 | 1
  readonly diamond?: boolean
}
const offSide = (v: number) => (isOff(v) ? (v < 0 ? -1 : 1) : 0)
const dots = computed((): Dot[] => {
  const p = props.report.presses
  const count = new Map<number, number>()
  const nth = (note: number) => {
    const n = (count.get(note) ?? 0) + 1
    count.set(note, n)
    return n
  }
  if (props.lens === 'loudness' && !every.value) return []
  if (props.lens === 'attack' || props.lens === 'release' || props.lens === 'loudness') {
    return p.note.flatMap((index, i): Dot[] => {
      const note = noteOf.value.get(index)
      if (note === undefined) return []
      const at = x(note.x) + 5 + jitter(nth(index)) * 1.3
      const primary = p.primary[i] === 1
      if (props.lens === 'attack') {
        const v = p.attack[i] as number
        return [
          {
            x: at,
            y: py(v),
            colour: v < 0 ? C.early : C.late,
            hollow: false,
            primary,
            off: offSide(v),
          },
        ]
      }
      if (props.lens === 'loudness') {
        const v = p.velocity[i] as number
        const { lo, hi } = vRange.value
        const { colour, diamond } = lookOf(note.hand)
        const off = v < lo ? 1 : v > hi ? -1 : 0
        return [{ x: at, y: vy(v), colour, hollow: false, primary, off, diamond }]
      }
      const v = p.release[i]
      const kind = p.releaseKind[i]
      if (v === null || v === undefined || kind === null || kind === undefined) return []
      const colour = kind === 0 ? C.inTime : kind === 3 ? C.late : C.early
      return [{ x: at, y: py(v), colour, hollow: kind === 2, primary, off: offSide(v) }]
    })
  }
  if (props.lens === 'together') {
    const t = props.report.together
    return t.x.map((at, i) => {
      const v = t.ms[i] as number
      return {
        x: x(at) + 5 + jitter(i) * 2,
        y: py(v),
        colour: v < 0 ? C.early : C.late,
        hollow: false,
        primary: t.primary[i] === true,
        off: offSide(v),
      }
    })
  }
  return []
})

const words = computed(() => lensWords(props.lens, props.report, props.loudnessView))
/** Of a long comparison the newest are drawn: said in the key, in room that's always there. */
const NOT_ALL = `Of the earlier times through, the newest ${REPORT.dotLoops} are drawn.`
const notAll = computed(() => inPhrases(NOT_ALL, props.report.phrases))
const keyNote = computed(() =>
  [words.value.note, ...(props.report.notDrawn > 0 ? [notAll.value] : [])].join(' '),
)

/** A line through the bars' middles, broken where a bar has nothing to show. */
interface LoudLine {
  readonly path: string
  readonly points: readonly (readonly [number, number])[]
  readonly band: string
  readonly colour: string
  readonly dash: string
  readonly primary: boolean
  /** Shows the middle half around it. */
  readonly banded: boolean
}
type BarValue = { readonly bar: number; readonly middle: number; low?: number; high?: number }
/** Half the width of a band with no bar beside it, px. */
const LONE = 9
function loudLine(
  values: readonly BarValue[],
  part: 'left' | 'right' | null,
  primary: boolean,
  banded = false,
) {
  const byBarNumber = new Map(values.map((v) => [v.bar, v]))
  const runs: { x: number; middle: number; low: number; high: number }[][] = [[]]
  for (const b of props.report.bars) {
    const v = byBarNumber.get(b.bar)
    if (v === undefined) {
      runs.push([])
      continue
    }
    runs[runs.length - 1]?.push({
      x: x(b.x + b.beats / 2),
      middle: vy(v.middle),
      low: vy(v.low ?? v.middle),
      high: vy(v.high ?? v.middle),
    })
  }
  const { colour, dash } = partLook(part)
  const at = (px: number, py: number) => `${px.toFixed(1)},${py.toFixed(1)}`
  const line: LoudLine = {
    path: runs.flatMap((run) => run.map((p, i) => `${i ? 'L' : 'M'}${at(p.x, p.middle)}`)).join(''),
    points: runs.flat().map((p) => [p.x, p.middle] as const),
    band: runs
      .filter((run) => run.length > 0)
      .map((run) => {
        const [only] = run
        const wide =
          run.length === 1 && only !== undefined
            ? [
                { ...only, x: only.x - LONE },
                { ...only, x: only.x + LONE },
              ]
            : run
        const above = wide.map((p) => at(p.x, p.high))
        const below = [...wide].reverse().map((p) => at(p.x, p.low))
        return `M${[...above, ...below].join('L')}Z`
      })
      .join(''),
    colour,
    dash,
    primary,
    banded,
  }
  return line
}
const loudLines = computed((): readonly LoudLine[] => {
  if (props.lens !== 'loudness' || every.value) return []
  const { parts, typical, before, loops } = loudness.value
  if (props.loudnessView === 'typical') {
    const ofPart = <T extends { readonly part: unknown }>(all: readonly T[], part: unknown) =>
      all.filter((t) => t.part === part)
    // The comparison's under this session's, and without a band: two would hide each other.
    return [
      ...parts.map((part) => loudLine(ofPart(before, part), part, false)),
      ...parts.map((part) => loudLine(ofPart(typical, part), part, true, true)),
    ].filter((l) => l.points.length > 0)
  }
  return loops.map((l) => loudLine(l.bars, l.part, l.primary))
})

/** A note's middle mark: in its hand's colour where the hands are known, else white. */
const middleColour = (note: ReportNote) => {
  const part = partOf(note.hand)
  return part === null ? '#fff' : partLook(part).colour
}
const ticks = computed(() => {
  if (props.lens === 'together') {
    // The worker's middle of each moment both hands play, on the left hand's note there.
    return notes.value.flatMap((n) => {
      const figure = byNote.value.get(n.index)?.together
      return figure ? [{ x: x(n.x) + 5, y: py(figure.middle), half: 10, colour: '#fff' }] : []
    })
  }
  return notes.value.flatMap((n) => {
    const f = byNote.value.get(n.index)
    const figure =
      props.lens === 'attack' ? f?.attack : props.lens === 'release' ? f?.release : null
    return figure ? [{ x: x(n.x) + 5, y: py(figure.middle), half: 7, colour: middleColour(n) }] : []
  })
})

const bands = computed(() =>
  notes.value.map((n) => ({
    x: x(n.x) - 1,
    w: Math.max(8, Math.min(13, (n.length / beats.value) * W.value)),
    band: n.bandMs,
  })),
)

const tempoPath = (line: { x: readonly number[]; percent: readonly number[] }) =>
  line.x
    .map(
      (at, i) => `${i ? 'L' : 'M'}${x(at).toFixed(1)},${ty(line.percent[i] as number).toFixed(1)}`,
    )
    .join('')

/** Rows share the height every tab has: thinner when there are many. */
const rowHeight = (rows: number, most: number, room: number) =>
  Math.min(most, room / Math.max(1, rows))
const pedalRows = computed(() => props.report.pedal)
const RP = computed(() => rowHeight(pedalRows.value.length, 10, PH.value))
const pedalGap = computed(() => (RP.value > 6 ? 2 : RP.value > 3 ? 1 : 0))
const chordRows = computed(() => props.report.chord?.rows ?? [])
const CHORD_AXIS = 26
const RC = computed(() => rowHeight(chordRows.value.length, 7, PH.value - CHORD_AXIS))
const chordY = (i: number) => top.value + RC.value / 2 + 1 + i * RC.value
/** Three round steps that cover the rows, over a width of its own: not the whole passage's. */
const chordStep = computed(() => {
  const longest = Math.max(0, ...chordRows.value.flatMap((r) => r.ms))
  return [20, 50, 100, 200, 500].find((step) => step * 3 >= longest) ?? 1000
})
const CHORD_W = 420
const cx = (ms: number) =>
  x(0) + (ms / (chordStep.value * 3)) * Math.min(CHORD_W, props.width - L.value - 30)
const CHORD_SHADES = computed(() => [0.3, 0.5, 0.8, 0.65, 0.15].map(shade))

const H = computed(() => top.value + PH.value + 24)
/** Signed, so the axis reads by itself (Matt, round 4): −100 ms, on time, +100 ms. */
function axisLabel(ms: number): string {
  if (ms === 0)
    return { release: 'in time', together: 'together' }[props.lens as string] ?? 'on time'
  return signedMs(ms)
}
type Wordings = readonly string[]
const NOT_ENOUGH: Wordings = ['not enough to measure', 'not enough', '–']
/** The bar's figures in the lens and a quieter second line, each from its longest wording on. */
function barTexts(bar: number): readonly [Wordings, Wordings] {
  const f = byBar.value.get(bar)
  if (isEmpty.value) return [['–'], []]
  if (f === undefined) return [[], []]
  // "Not matched", never "not played": some were played, outside the window (Matt, round 4).
  const notPlayed = [`${Math.round(f.notPlayed * 100)}% not matched`]
  if (props.lens === 'pedal') {
    const share = `${f.pedalChanged} of ${loopsThrough.value.get(bar) ?? 0}`
    return [[`${share} loops`, share], f.pedalChanged > 0 ? ['pedal changed'] : []]
  }
  if (props.lens === 'chords') {
    if (f.chords === null) return [['no chords'], []]
    const ms = `${Math.round(f.chords.middle)} ms`
    return [[`${ms} apart`, ms], []]
  }
  if (props.lens === 'together') {
    if (f.together === null || f.together.count < ENOUGH.loops) return [['too few', '–'], []]
    const m = f.together.middle
    const text =
      Math.abs(m) < 5
        ? 'together'
        : `left ${Math.round(Math.abs(m))} ms ${m < 0 ? 'first' : 'after'}`
    return [
      [`${text}, ±${Math.round(f.together.spread)}`, text, signedMs(m)],
      [`${f.together.count} pairs`],
    ]
  }
  if (props.lens === 'loudness') {
    const own = loudness.value.typical.filter((t) => t.bar === bar)
    const [first = [], second = []] = own.map(({ part, low, middle, high }): Wordings => {
      const { letter } = partLook(part)
      const value = `${letter === '' ? '' : `${letter} `}${Math.round(middle)}`
      return [`${value} ±${Math.round((high - low) / 2)}`, value]
    })
    if (own.length > 0) return [first, second]
    return [NOT_ENOUGH, []]
  }
  if (!f.enough) return [NOT_ENOUGH, []]
  if (props.lens === 'tempo') {
    if (f.tempo === null) return [[], notPlayed]
    const d = f.tempo.middle - 100
    const size = `${Math.abs(d).toFixed(0)}%`
    const same = Math.abs(d) < 0.5
    const text = same ? 'as the song' : `${size} ${d > 0 ? 'faster' : 'slower'}`
    const short = same ? '0%' : `${d > 0 ? '+' : '−'}${size}`
    return [[`${text}, ±${f.tempo.spread.toFixed(0)}%`, text, short], notPlayed]
  }
  const release = props.lens === 'release'
  const figure = release ? f.release : f.attack
  if (figure === null) return [[], notPlayed]
  const inWords = (late: string) => {
    const text = timingLabel(figure.middle, { early: 'early', late })
    return release && text === 'on time' ? 'in time' : text
  }
  const spread = `±${Math.round(figure.spread)}`
  return [
    [
      `${inWords(release ? 'held over' : 'late')}, ${spread}`,
      inWords(release ? 'held' : 'late'),
      signedMs(figure.middle),
    ],
    notPlayed,
  ]
}
/** Loops through each bar, as its notes' figures count them. */
const loopsThrough = computed(() => {
  const out = new Map<number, number>()
  for (const n of notes.value) {
    const loops = byNote.value.get(n.index)?.loops ?? 0
    out.set(n.bar, Math.max(out.get(n.bar) ?? 0, loops))
  }
  return out
})
const barNarrow = computed(() => Math.min(...props.report.bars.map(barWidth)) < 200)

/** Narrow bars have their number on a row of its own, over the figure. */
const stacked = computed(() => props.phone || barNarrow.value)
/** The second line is a hand's on Loudness: there it's kept on a phone too. */
const twoLines = computed(
  () => !props.phone || (props.lens === 'loudness' && loudness.value.parts.length > 1),
)
const headH = computed(() => (stacked.value && twoLines.value ? 50 : 34))
const HEAD = { pad: 7, figure: 12, second: 10.5 }
const headers = computed(() => {
  const { bars } = props.report
  const texts = bars.map((b) => barTexts(b.bar))
  const room = (b: { bar: number; beats: number }) =>
    barWidth(b) - 3 - 2 * HEAD.pad - (stacked.value ? 0 : textWidth(`Bar ${b.bar}`, 12) + 12)
  const fit = (row: 0 | 1, size: number) =>
    fitTexts(
      bars.map((b, i) => ({ wordings: texts[i]?.[row] ?? [], room: room(b) })),
      (text) => textWidth(text, size),
    )
  const figures = fit(0, props.phone ? HEAD.second : HEAD.figure)
  const seconds = twoLines.value ? fit(1, HEAD.second) : []
  return bars.map((b, i) => ({
    ...b,
    figure: figures[i] ?? '',
    second: seconds[i] ?? '',
    // In full, whatever fits: for a pointer or a screen reader.
    full: [texts[i]?.[0][0], texts[i]?.[1][0]].filter((t) => t !== undefined).join(', '),
  }))
})
</script>

<template>
  <p class="what" data-testid="chart-what">{{ words.what }}</p>
  <div class="chart" data-testid="passage-bars" :data-lens="lens">
    <div class="scroller">
      <svg
        :width="svgWidth"
        :height="H + headH + 10"
        :viewBox="`0 ${-headH - 10} ${svgWidth} ${H + headH + 10}`"
        class="lens"
        role="img"
        :aria-label="`The passage's notes by ${lens}`"
      >
        <g v-for="b in headers" :key="b.bar" :data-testid="`bar-${b.bar}`">
          <title>Bar {{ b.bar }}: {{ b.full }}</title>
          <rect
            :x="x(b.x)"
            :y="-headH - 6"
            :width="barWidth(b) - 3"
            :height="headH"
            rx="6"
            class="bar"
            data-testid="bar-head"
          />
          <template v-if="stacked">
            <text :x="x(b.x) + HEAD.pad" :y="-headH + 7" class="b1">{{ b.bar }}</text>
            <text
              :x="x(b.x) + HEAD.pad"
              :y="-headH + 22"
              :class="phone ? 'b3 ph' : 'b2'"
              data-testid="bar-figure"
            >
              {{ b.figure }}
            </text>
            <text
              v-if="b.second"
              :x="x(b.x) + HEAD.pad"
              :y="-headH + 37"
              class="b3"
              :class="{ ph: phone }"
              data-testid="bar-second"
            >
              {{ b.second }}
            </text>
          </template>
          <template v-else>
            <text :x="x(b.x) + HEAD.pad" y="-19" class="b1">Bar {{ b.bar }}</text>
            <text
              :x="x(b.x) + barWidth(b) - 3 - HEAD.pad"
              y="-25"
              text-anchor="end"
              class="b2"
              data-testid="bar-figure"
            >
              {{ b.figure }}
            </text>
            <text
              v-if="b.second"
              :x="x(b.x) + barWidth(b) - 3 - HEAD.pad"
              y="-12"
              text-anchor="end"
              class="b3"
              data-testid="bar-second"
            >
              {{ b.second }}
            </text>
          </template>
          <line :x1="x(b.x)" :x2="x(b.x)" y1="0" :y2="H - 20" class="barline" />
        </g>
        <text
          v-for="m in labelled"
          :key="m"
          :x="L - 4"
          :y="y(m) + ROW - 2"
          text-anchor="end"
          class="ax"
        >
          {{ noteName(m) }}
        </text>
        <rect
          v-for="n in notes"
          :key="n.index"
          :x="x(n.x) + 1"
          :y="y(n.midi) + 1"
          :width="Math.max(4, (n.length / beats) * W - 2)"
          :height="Math.max(2, ROW - 2)"
          rx="3"
          :fill="fill(n)"
          :stroke="fill(n) === 'transparent' ? C.outline : 'none'"
          stroke-width="1"
          data-testid="lens-note"
          :data-fill="fill(n)"
        />
        <template v-if="least">
          <template v-if="lens === 'release'">
            <rect
              v-for="(b, i) in bands"
              :key="i"
              :x="b.x"
              :y="py(-b.band)"
              :width="b.w"
              :height="py(b.band) - py(-b.band)"
              class="band"
            />
          </template>
          <g v-for="a in range.ticks" :key="a">
            <line
              :x1="L"
              :x2="svgWidth - 8"
              :y1="py(a)"
              :y2="py(a)"
              :class="a === 0 ? 'zero' : 'grid'"
            />
            <text :x="L - 4" :y="py(a) + 4" text-anchor="end" class="ax">{{ axisLabel(a) }}</text>
          </g>
          <text :x="L - 4" :y="top - 13" text-anchor="end" class="ax">
            {{ lens === 'together' ? 'left 1st' : 'early' }}
          </text>
          <text :x="L - 4" :y="top + PH + 19" text-anchor="end" class="ax">
            {{ lens === 'together' ? 'right 1st' : lens === 'release' ? 'held' : 'late' }}
          </text>
        </template>
        <template v-if="lens === 'loudness'">
          <g v-for="a in vRange.ticks" :key="a">
            <line :x1="L" :x2="svgWidth - 8" :y1="vy(a)" :y2="vy(a)" class="grid" />
            <text :x="L - 4" :y="vy(a) + 4" text-anchor="end" class="ax">{{ a }}</text>
          </g>
          <text :x="L - 4" :y="top - 13" text-anchor="end" class="ax">loud</text>
          <text :x="L - 4" :y="top + PH + 19" text-anchor="end" class="ax">soft</text>
          <g
            v-for="(l, i) in loudLines"
            :key="`l${i}`"
            :opacity="l.primary ? 1 : 0.38"
            data-testid="loud-line"
            :data-primary="l.primary"
          >
            <path v-if="l.banded" :d="l.band" :fill="l.colour" opacity="0.24" />
            <path
              :d="l.path"
              fill="none"
              :stroke="l.colour"
              :stroke-width="l.primary ? 2 : 1.4"
              :stroke-dasharray="l.dash"
            />
            <template v-if="l.primary || l.points.length === 1">
              <circle
                v-for="[cxAt, cyAt] in l.points"
                :key="cxAt"
                :cx="cxAt"
                :cy="cyAt"
                r="3"
                :fill="l.colour"
              />
            </template>
          </g>
        </template>
        <template v-if="lens === 'tempo'">
          <g v-for="a in tempoRange.ticks" :key="a">
            <line
              :x1="L"
              :x2="svgWidth - 8"
              :y1="ty(a)"
              :y2="ty(a)"
              :class="a === 100 ? 'zero' : 'grid'"
            />
            <text :x="L - 4" :y="ty(a) + 4" text-anchor="end" class="ax">{{ a }}%</text>
          </g>
          <path
            v-for="(l, i) in report.tempo.loops"
            :key="i"
            :d="tempoPath(l)"
            class="thin"
            :class="{ primary: l.primary }"
            data-testid="tempo-line"
          />
          <path :d="tempoPath(report.tempo.before)" class="before" data-testid="tempo-before" />
          <path :d="tempoPath(report.tempo.middle)" class="thick" data-testid="tempo-middle" />
        </template>
        <template v-if="lens === 'pedal'">
          <g
            v-for="(r, i) in pedalRows"
            :key="i"
            :opacity="r.primary ? 1 : 0.4"
            data-testid="pedal-row"
            :data-primary="r.primary"
          >
            <rect
              v-for="(s, j) in r.down"
              :key="j"
              :x="x(s[0])"
              :y="top + i * RP"
              :width="Math.max(0, x(s[1]) - x(s[0]))"
              :height="RP - pedalGap"
              class="ped"
            />
            <circle
              v-for="u in r.ups"
              :key="u"
              :cx="x(u)"
              :cy="top + i * RP + (RP - pedalGap) / 2"
              :r="Math.min(3, Math.max(1, RP / 2))"
              class="up"
            />
          </g>
          <template v-if="report.pedal.length > 0">
            <text :x="L - 4" :y="top + 8" text-anchor="end" class="ax">newest</text>
            <text
              v-if="pedalRows.length > 1"
              :x="L - 4"
              :y="top + Math.max(22, pedalRows.length * RP)"
              text-anchor="end"
              class="ax"
            >
              oldest
            </text>
          </template>
        </template>
        <template v-if="lens === 'chords'">
          <g v-for="a in [0, 1, 2, 3].map((n) => n * chordStep)" :key="a">
            <line :x1="cx(a)" :x2="cx(a)" :y1="top" :y2="top + PH - 20" class="grid" />
            <text :x="cx(a)" :y="top + PH - 6" text-anchor="middle" class="ax">
              {{ a }}{{ a ? '' : ' ms' }}
            </text>
          </g>
          <g
            v-for="({ ms: row, primary }, i) in chordRows"
            :key="i"
            :opacity="primary ? 1 : 0.4"
            data-testid="chord-row"
            :data-primary="primary"
          >
            <line
              :x1="cx(0)"
              :x2="cx(Math.max(...row))"
              :y1="chordY(i)"
              :y2="chordY(i)"
              stroke="#3a4760"
            />
            <circle
              v-for="(ms, j) in row"
              :key="j"
              :cx="cx(ms)"
              :cy="chordY(i)"
              :r="Math.min(3, RC * 0.6)"
              :fill="CHORD_SHADES[j % CHORD_SHADES.length]"
            />
          </g>
        </template>
        <template v-for="(d, i) in dots" :key="`d${i}`">
          <path
            v-if="d.off === 0 && d.diamond"
            :d="`M${d.x},${d.y - 3.4}l3.4,3.4l-3.4,3.4l-3.4,-3.4z`"
            :fill="d.colour"
            :opacity="d.primary ? 0.95 : 0.45"
            data-testid="press-dot"
            :data-primary="d.primary"
          />
          <circle
            v-else-if="d.off === 0"
            :cx="d.x"
            :cy="d.y"
            :r="phone ? 2 : 2.6"
            :fill="d.hollow ? 'none' : d.colour"
            :stroke="d.hollow ? d.colour : 'none'"
            :opacity="d.primary ? 0.95 : 0.45"
            data-testid="press-dot"
            :data-primary="d.primary"
          />
          <!-- Off the chart: an arrowhead at the edge it left by. -->
          <path
            v-else
            :d="`M${d.x - 3.5},${d.y}h7l-3.5,${d.off * 5}z`"
            :fill="d.colour"
            :opacity="d.primary ? 0.95 : 0.45"
            data-testid="press-off"
          />
        </template>
        <!-- Each with a dark edge, to stand clear of the dots. -->
        <g v-for="(t, i) in ticks" :key="`m${i}`">
          <line :x1="t.x - t.half - 1" :x2="t.x + t.half + 1" :y1="t.y" :y2="t.y" class="edge" />
          <line
            :x1="t.x - t.half"
            :x2="t.x + t.half"
            :y1="t.y"
            :y2="t.y"
            class="mid"
            :stroke="t.colour"
          />
        </g>
      </svg>
    </div>
    <p v-if="isEmpty" class="nothing" data-testid="nothing-to-measure">
      <b>Too little measured playing in this session to analyse.</b>
      A tempo needs at least {{ ENOUGH.loops }} measured
      {{ inPhrases('times through', report.phrases) }}. Pick another session below.
    </p>
  </div>
  <ChartKey
    :items="words.key"
    :note="keyNote"
    :longest="`${words.note} ${notAll}`"
    data-testid="chart-key"
  />
</template>

<style scoped>
.chart {
  position: relative;
}
/* In front of the empty chart, over its lower half: the notes stay in sight. */
.nothing {
  position: absolute;
  top: 66%;
  left: 50%;
  width: max-content;
  max-width: min(460px, 92%);
  margin: 0;
  padding: 12px 16px;
  border-radius: 10px;
  background: rgb(11 16 32 / 92%);
  box-shadow: 0 0 0 1px var(--divider);
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.45;
  text-align: center;
  transform: translate(-50%, -50%);
}
.nothing b {
  display: block;
  color: var(--text-1);
  font-weight: 500;
}
.scroller {
  overflow-x: auto;
  overflow-y: hidden;
}
.lens {
  display: block;
}
.what {
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.45;
}
.bar {
  fill: rgb(255 255 255 / 5%);
}
.b1,
.b2 {
  fill: var(--text-1);
  font-size: 12px;
}
.b3,
.ax {
  fill: var(--text-3);
  font-size: 10.5px;
}
.b3.ph {
  fill: var(--text-1);
}
.barline {
  stroke: rgb(255 255 255 / 10%);
}
.grid {
  stroke: rgb(255 255 255 / 6%);
}
.zero {
  stroke: rgb(255 255 255 / 34%);
}
.band {
  fill: rgb(255 255 255 / 9%);
}
.mid {
  stroke-width: 2.5px;
}
.edge {
  stroke: #05070f;
  stroke-width: 5px;
}
.thin {
  fill: none;
  stroke: rgb(var(--secondary-rgb) / 13%);
}
.thin.primary {
  stroke: rgb(var(--secondary-rgb) / 42%);
}
.before {
  fill: none;
  stroke: #a7b0c6;
  stroke-width: 2px;
  stroke-dasharray: 5 3;
}
.thick {
  fill: none;
  stroke: var(--secondary);
  stroke-width: 2.5px;
}
.ped {
  fill: rgb(var(--secondary-rgb) / 38%);
}
.up {
  fill: #fff;
}
</style>
