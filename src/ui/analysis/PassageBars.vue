<script setup lang="ts">
import { computed } from 'vue'

import type { BarFigures } from '@/core/analysis/BarFigures'
import type { Lens } from '@/core/analysis/Lens'
import type { NoteFigures } from '@/core/analysis/NoteFigures'
import type { PassageReport } from '@/core/analysis/PassageReport'
import { quantile } from '@/core/analysis/quantile'
import type { ReportNote } from '@/core/analysis/ReportNote'

import { ANALYSIS_COLOURS as C } from './ANALYSIS_COLOURS'
import { divergeColour } from './divergeColour'
import { fitTexts } from './fitTexts'
import { mixColour } from './mixColour'
import { signedMs } from './signedMs'
import { textWidth } from './textWidth'
import { timingLabel } from './timingLabel'
import { timingRange } from './timingRange'
import { useMenuColours } from './useMenuColours'

/**
 * A passage's bars and notes, coloured by a lens, with the presses under them (milestone 18,
 * round 1's mockups): notes as a small piano roll, each bar's figures above it, and one dot a press
 * below. Long passages scroll sideways: a beat never gets narrower than a dot needs.
 */
const props = defineProps<{
  readonly report: PassageReport
  readonly lens: Lens
  readonly width: number
  readonly phone: boolean
}>()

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
      // Neutral, dim to bright white: blue beside Attack could read as early (Matt, round 5).
      return mixColour('#3a4252', '#ffffff', (f.loudness.middle - lo) / Math.max(1, hi - lo))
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
const PH = computed(() => (props.phone ? 120 : 150))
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
const vy = (v: number) =>
  top.value + PH.value - ((Math.max(40, Math.min(127, v)) - 40) / 87) * PH.value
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
  readonly recent: boolean
  /** Beyond the chart: −1 above it (early), 1 below. */
  readonly off: -1 | 0 | 1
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
  if (props.lens === 'attack' || props.lens === 'release' || props.lens === 'loudness') {
    return p.note.flatMap((index, i): Dot[] => {
      const note = noteOf.value.get(index)
      if (note === undefined) return []
      const at = x(note.x) + 5 + jitter(nth(index)) * 1.3
      const recent = p.recent[i] === 1
      if (props.lens === 'attack') {
        const v = p.attack[i] as number
        return [
          {
            x: at,
            y: py(v),
            colour: v < 0 ? C.early : C.late,
            hollow: false,
            recent,
            off: offSide(v),
          },
        ]
      }
      if (props.lens === 'loudness') {
        return [
          {
            x: at,
            y: vy(p.velocity[i] as number),
            colour: '#dfe4ee',
            hollow: false,
            recent,
            off: 0,
          },
        ]
      }
      const v = p.release[i]
      const kind = p.releaseKind[i]
      if (v === null || v === undefined || kind === null || kind === undefined) return []
      const colour = kind === 0 ? '#9aa5bd' : kind === 3 ? C.late : C.early
      return [{ x: at, y: py(v), colour, hollow: kind === 2, recent, off: offSide(v) }]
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
        recent: true,
        off: offSide(v),
      }
    })
  }
  return []
})

const offCount = computed(() => dots.value.filter((d) => d.off !== 0).length)

const ticks = computed(() => {
  if (props.lens === 'together') {
    // The worker's middle of each moment both hands play, on the left hand's note there.
    return notes.value.flatMap((n) => {
      const figure = byNote.value.get(n.index)?.together
      return figure ? [{ x: x(n.x) + 5, y: py(figure.middle), half: 10 }] : []
    })
  }
  return notes.value.flatMap((n) => {
    const f = byNote.value.get(n.index)
    const figure =
      props.lens === 'attack'
        ? f?.attack
        : props.lens === 'release'
          ? f?.release
          : props.lens === 'loudness'
            ? f?.loudness
            : null
    if (!figure) return []
    const at = props.lens === 'loudness' ? vy(figure.middle) : py(figure.middle)
    return [{ x: x(n.x) + 5, y: at, half: 7 }]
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

const RP = computed(() => Math.max(5, Math.min(9, 190 / Math.max(1, props.report.pedal.length))))
const chordRows = computed(() => props.report.chord?.rows ?? [])
const chordMax = computed(() => Math.max(60, ...chordRows.value.flat()))
const cx = (ms: number) => x(0) + (ms / chordMax.value) * Math.min(420, W.value - 10)
const CHORD_SHADES = computed(() => [0.3, 0.5, 0.8, 0.65, 0.15].map(shade))

const panelH = computed(() =>
  props.lens === 'pedal'
    ? Math.max(20, props.report.pedal.length * RP.value)
    : props.lens === 'chords'
      ? Math.max(40, chordRows.value.length * 7 + 26)
      : PH.value,
)
const H = computed(() => top.value + panelH.value + 24)
/** Signed, so the chart reads without its caption (Matt, round 4): −100 ms, on time, +100 ms. */
function axisLabel(ms: number): string {
  if (ms === 0)
    return { release: 'in time', together: 'together' }[props.lens as string] ?? 'on time'
  return signedMs(ms)
}
type Wordings = readonly string[]
/** The bar's figures in the lens and a quieter second line, each from its longest wording on. */
function barTexts(bar: number): readonly [Wordings, Wordings] {
  const f = byBar.value.get(bar)
  if (f === undefined) return [[], []]
  // "Not matched", never "not played": some were played, outside the window (Matt, round 4).
  const notPlayed = [`${Math.round(f.notPlayed * 100)}% not matched`]
  if (props.lens === 'pedal') {
    const share = `${f.pedalChanged} of ${loopsThrough.value.get(bar) ?? 0}`
    return [[`${share} loops`, share], f.pedalChanged > 0 ? ['pedal changed'] : []]
  }
  if (props.lens === 'chords') {
    if (f.chords === null) return [['no chords', '–'], []]
    const ms = `${Math.round(f.chords.middle)} ms`
    return [[`${ms} apart`, ms], []]
  }
  if (props.lens === 'together') {
    if (f.together === null || f.together.count < 3) return [['too few', '–'], []]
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
  if (!f.enough) return [['not enough to measure', 'not enough', '–'], []]
  if (props.lens === 'tempo') {
    if (f.tempo === null) return [[], notPlayed]
    const d = f.tempo.middle - 100
    const size = `${Math.abs(d).toFixed(0)}%`
    const same = Math.abs(d) < 0.5
    const text = same ? 'as the song' : `${size} ${d > 0 ? 'faster' : 'slower'}`
    const short = same ? '0%' : `${d > 0 ? '+' : '−'}${size}`
    return [[`${text}, ±${f.tempo.spread.toFixed(0)}%`, text, short], notPlayed]
  }
  if (props.lens === 'loudness') {
    if (f.loudness === null) return [[], notPlayed]
    const middle = `${Math.round(f.loudness.middle)}`
    return [[`${middle}, ±${Math.round(f.loudness.spread)}`, middle], notPlayed]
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
const headH = computed(() => (barNarrow.value && !props.phone ? 50 : 34))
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
  const seconds = props.phone ? [] : fit(1, HEAD.second)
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
  <div class="scroller" data-testid="passage-bars" :data-lens="lens">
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
          <text v-if="b.second" :x="x(b.x) + HEAD.pad" :y="-headH + 37" class="b3">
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
        :stroke="fill(n) === 'transparent' ? '#59637a' : 'none'"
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
        <g v-for="a in [60, 80, 100, 120]" :key="a">
          <line :x1="L" :x2="svgWidth - 8" :y1="vy(a)" :y2="vy(a)" class="grid" />
          <text :x="L - 4" :y="vy(a) + 4" text-anchor="end" class="ax">{{ a }}</text>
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
        <path v-for="(l, i) in report.tempo.loops" :key="i" :d="tempoPath(l)" class="thin" />
        <path :d="tempoPath(report.tempo.middle)" class="thick" data-testid="tempo-middle" />
      </template>
      <template v-if="lens === 'pedal'">
        <g v-for="(r, i) in report.pedal" :key="i">
          <rect
            v-for="(s, j) in r.down"
            :key="j"
            :x="x(s[0])"
            :y="top + i * RP"
            :width="Math.max(0, x(s[1]) - x(s[0]))"
            :height="RP - 2"
            class="ped"
          />
          <circle
            v-for="u in r.ups"
            :key="u"
            :cx="x(u)"
            :cy="top + i * RP + (RP - 2) / 2"
            r="3"
            class="up"
          />
        </g>
        <template v-if="report.pedal.length > 0">
          <text :x="L - 4" :y="top + 8" text-anchor="end" class="ax">loop 1</text>
          <text :x="L - 4" :y="top + panelH" text-anchor="end" class="ax">
            {{ report.pedal.length }}
          </text>
        </template>
      </template>
      <template v-if="lens === 'chords' && report.chord">
        <g v-for="a in [0, 20, 40, 60]" :key="a">
          <line :x1="cx(a)" :x2="cx(a)" :y1="top" :y2="top + panelH - 20" class="grid" />
          <text :x="cx(a)" :y="top + panelH - 6" text-anchor="middle" class="ax">
            {{ a }}{{ a ? '' : ' ms' }}
          </text>
        </g>
        <g v-for="(row, i) in chordRows" :key="i">
          <line
            :x1="cx(0)"
            :x2="cx(Math.max(...row))"
            :y1="top + 5 + i * 7"
            :y2="top + 5 + i * 7"
            stroke="#3a4760"
          />
          <circle
            v-for="(ms, j) in row"
            :key="j"
            :cx="cx(ms)"
            :cy="top + 5 + i * 7"
            r="3"
            :fill="CHORD_SHADES[j % CHORD_SHADES.length]"
          />
        </g>
      </template>
      <template v-for="(d, i) in dots" :key="`d${i}`">
        <circle
          v-if="d.off === 0"
          :cx="d.x"
          :cy="d.y"
          :r="phone ? 2 : 2.6"
          :fill="d.hollow ? 'none' : d.colour"
          :stroke="d.hollow ? d.colour : 'none'"
          :opacity="d.recent ? 0.95 : 0.45"
          data-testid="press-dot"
        />
        <!-- Off the chart: an arrowhead at the edge it left by. -->
        <path
          v-else
          :d="`M${d.x - 3.5},${d.y}h7l-3.5,${d.off * 5}z`"
          :fill="d.colour"
          :opacity="d.recent ? 0.95 : 0.45"
          data-testid="press-off"
        />
      </template>
      <line
        v-for="(t, i) in ticks"
        :key="`m${i}`"
        :x1="t.x - t.half"
        :x2="t.x + t.half"
        :y1="t.y"
        :y2="t.y"
        class="mid"
      />
    </svg>
  </div>
  <p v-if="offCount > 0" class="off" data-testid="off-chart">
    {{ offCount === 1 ? '1 press is' : `${offCount} presses are` }} too far off for this scale: an
    arrowhead at the edge.
  </p>
</template>

<style scoped>
.scroller {
  overflow-x: auto;
  overflow-y: hidden;
}
.lens {
  display: block;
}
.off {
  margin: -8px 0 0;
  color: var(--text-3);
  font-size: 12px;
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
  stroke: #fff;
  stroke-width: 2px;
}
.thin {
  fill: none;
  stroke: rgb(var(--secondary-rgb) / 22%);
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
