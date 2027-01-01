<script setup lang="ts">
import { computed } from 'vue'

import type { Lens } from '@/core/analysis/Lens'
import type { MeasureId } from '@/core/analysis/MeasureId'
import type { MeasureValues } from '@/core/analysis/MeasureValues'
import type { PassageReport } from '@/core/analysis/PassageReport'
import { REPORT } from '@/core/analysis/REPORT'

import ChartKey from './ChartKey.vue'
import { inPhrases } from './inPhrases'
import { LENS_INFO } from './LENS_INFO'
import { lensMeasures } from './lensMeasures'
import { measureText } from './measureText'
import { niceTop } from './niceTop'
import type { OverTimeKind } from './OverTimeKind'
import { overTimeWords } from './overTimeWords'
import { partLook } from './partLook'
import { sessionName } from './sessionName'
import { signedMs } from './signedMs'
import { textWidth } from './textWidth'
import { timingRange } from './timingRange'
import { useMenuColours } from './useMenuColours'

/**
 * One of the passage page's views over time (milestone 18, round 1's catalogue), drawn from the
 * worker's figures. They cover the primary session and the time range, the chosen tempo brighter
 * than the others; the comparisons are at that tempo only (milestone 19).
 */
const props = defineProps<{
  readonly kind: OverTimeKind
  readonly report: PassageReport
  readonly lens: Lens
  readonly width: number
  readonly phone: boolean
}>()

const menu = useMenuColours()
const info = computed(() => LENS_INFO[props.lens])
const unit = computed(() => info.value.unit)
const sign = computed(() => info.value.sign)
/** Loudness has a line for each hand. */
const measures = computed(() => lensMeasures(props.lens, props.report))
const isMeasured = (values: MeasureValues) => measures.value.some((m) => values[m.key] !== null)
/** Today's, in the Primary colour, as Home and Stats mark today. */
const isToday = (at: number) => new Date(at).toDateString() === new Date().toDateString()
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

const sessions = computed(() => props.report.sessions)
const filter = computed(() => props.report.filter)
const tempoText = computed(() => `${Math.round(filter.value.tempoPercent ?? 100)}%`)
/** The time range's and the primary one. */
const inRange = computed(() =>
  [...filter.value.compared, filter.value.primary].flatMap((i) => sessions.value[i] ?? []),
)
const loops = computed(() => props.report.loops.filter((l) => isMeasured(l.values)))
const X0 = 44
const W = computed(() => props.width - X0 - 14)
const line = (p: readonly { x: number; y: number }[]) =>
  p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join('')
const sameDay = computed(() => {
  const days = new Set(inRange.value.map((s) => DAY_MONTH.format(s.at)))
  return days.size < 2
})

// The measure loop by loop, with the tempo under it.
/** Room beside the lines' ends for their last figures. */
const beside = computed(() => {
  const texts = measures.value.map(({ key }) => {
    const v = loops.value.reduce<number | null>((found, l) => l.values[key] ?? found, null)
    return v === null ? '' : measureText(v, unit.value, sign.value)
  })
  return Math.max(...texts.map((t) => Math.ceil(textWidth(t, 13)))) + 10
})
const lineEnd = computed(() => W.value - beside.value)
const points = computed(() =>
  loops.value.map((l, i) => ({
    x: X0 + 8 + (i / Math.max(1, loops.value.length - 1)) * (lineEnd.value - 8),
    session: l.session,
    tempo: l.tempoPercent,
    values: l.values,
  })),
)
/** Smaller where they'd run together. */
const pointR = computed(() => (points.value.length > REPORT.dotLoops ? 3 : 4))
const lines = computed(() =>
  measures.value.map(({ key, colour, dash }) => {
    const own = points.value.flatMap((p) => {
      const v = p.values[key]
      const chosen = p.tempo === filter.value.tempoPercent
      return v === null ? [] : [{ x: p.x, v, session: p.session, chosen }]
    })
    // It breaks between sessions.
    const parts = [...new Set(own.map((p) => p.session))].map((session) =>
      own.filter((p) => p.session === session),
    )
    return { key, colour, dash, own, parts }
  }),
)
const allValues = computed(() => lines.value.flatMap((l) => l.own.map((p) => p.v)))
/** From 0 where every loop is early, as releases often are. */
const vMax = computed(() => {
  const isAllEarly = allValues.value.length > 0 && allValues.value.every((v) => v < 0)
  return isAllEarly ? 0 : niceTop(Math.max(1, ...allValues.value))
})
const vMin = computed(() => -niceTop(Math.max(0, ...allValues.value.map((v) => -v))) || 0)
const axisText = (v: number) =>
  v === 0 ? `${sign.value}0` : measureText(Math.abs(v) >= 2 ? Math.round(v) : v, '', sign.value)
const y1 = (v: number) => 116 - ((v - vMin.value) / Math.max(1e-9, vMax.value - vMin.value)) * 110
const yAxis = computed(() => [vMin.value, (vMin.value + vMax.value) / 2, vMax.value])
const tempi = computed(() => points.value.map((p) => p.tempo))
const tLo = computed(() => Math.min(...tempi.value))
const tHi = computed(() => Math.max(...tempi.value))
const ty = (v: number) =>
  176 - ((v - tLo.value) / Math.max(1, tHi.value - tLo.value)) * (tLo.value === tHi.value ? 0 : 24)
const tempoPath = computed(() =>
  line(
    points.value.flatMap((p, i) => {
      const before = points.value[i - 1]
      return before === undefined
        ? [{ x: p.x, y: ty(p.tempo) }]
        : [
            { x: p.x, y: ty(before.tempo) },
            { x: p.x, y: ty(p.tempo) },
          ]
    }),
  ),
)
const VALUE_H = 15
/** Each line's last figure, beside its end: clear of the line and its dots. */
const lastValues = computed(() => {
  const ends = lines.value.flatMap(({ key, own }) => {
    const last = own[own.length - 1]
    return last === undefined ? [] : [{ key, x: last.x + 9, y: y1(last.v) + 4, v: last.v }]
  })
  const sorted = ends.sort((a, b) => a.y - b.y)
  const [top, bottom] = sorted
  const push = top && bottom ? Math.max(0, VALUE_H - (bottom.y - top.y)) / 2 : 0
  return sorted.map((e, i) => ({ ...e, y: e.y + (i === 0 ? -push : push) }))
})
const firstAt = computed(() => loops.value[0]?.at ?? 0)
const lastAt = computed(() => loops.value[loops.value.length - 1]?.at ?? 0)

// The primary session against the one before and the best.
const primary = computed(() => props.report.compare.primary)
const before = computed(() => props.report.compare.before)
const best = computed(() => props.report.compare.best)
const ROWS: readonly {
  readonly name: string
  readonly key: MeasureId
  readonly unit: string
  readonly sign: '±' | ''
}[] = [
  { name: 'Attack spread', key: 'attackSpread', unit: 'ms', sign: '±' },
  { name: 'Release, early', key: 'release', unit: 'ms', sign: '' },
  { name: 'Tempo evenness', key: 'tempoVariation', unit: '%', sign: '±' },
]
const loudnessRows = computed(() =>
  lensMeasures('loudness', props.report).map(({ key }, i) => ({
    name: `Loudness, ${partLook(props.report.loudness.parts[i] ?? null).name}`,
    key,
    unit: '',
    sign: '±' as const,
  })),
)
const rows = computed(() =>
  [...ROWS, ...loudnessRows.value].flatMap((r) => {
    const value = (s: typeof primary.value) => {
      const v = s?.values[r.key]
      if (v === null || v === undefined) return null
      // Releases: how early, the usual way to be off; held over reads as 0 here.
      return r.key === 'release' ? Math.max(0, -v) : Math.abs(v)
    }
    const l = value(primary.value)
    if (l === null) return []
    const b = value(before.value)
    const t = value(best.value)
    // To the data, with room to its right: at the very edge a dot would look cut off.
    return [{ ...r, l, b, t, max: niceTop(Math.max(l, b ?? 0, t ?? 0, 0.4) * 1.2) }]
  }),
)
/** The scales start past the longest name. */
const RX = computed(() =>
  Math.max(130, ...rows.value.map((r) => Math.ceil(textWidth(r.name, 12.5)) + 12)),
)
const rx = (v: number, max: number) => RX.value + (v / max) * (props.width - RX.value - 74)
const nameOf = (s: { readonly at: number }) => sessionName(s.at, sessions.value)

// The tempo it holds at.
const holds = computed(() => props.report.holds)
const hLo = computed(() => Math.min(...holds.value.tempi.map((t) => t.tempoPercent)) - 8)
const hHi = computed(() => Math.max(...holds.value.tempi.map((t) => t.tempoPercent)) + 8)
const hx = (t: number) => X0 + ((t - hLo.value) / Math.max(1, hHi.value - hLo.value)) * W.value
const hMax = computed(() =>
  niceTop(Math.max(100, holds.value.limitMs * 2, ...holds.value.tempi.flatMap((t) => t.spreads))),
)
const hy = (v: number) => 116 - (Math.min(hMax.value, v) / hMax.value) * 110
/** The limit is in the key, its line often under the marks: on the axis where it's clear of the others. */
const holdAxis = computed(() => {
  const { limitMs } = holds.value
  const clear = [0, hMax.value].every((a) => Math.abs(hy(a) - hy(limitMs)) >= 14)
  return [0, ...(clear ? [limitMs] : []), Math.round(hMax.value)]
})

// The primary session against the comparison.
const periods = computed(() => props.report.periods)
const periodNames = computed((): readonly [string, string] => [
  `earlier at ${tempoText.value}`,
  'this session',
])
const periodBars = computed(() => {
  const p = periods.value
  if (p === null) return []
  return p.after.bars.map((after) => ({
    bar: after.bar,
    sides: [p.before.bars.find((b) => b.bar === after.bar)?.attack ?? null, after.attack],
  }))
})
const PERIOD_ROW = 41
const periodRows = computed(() => periodBars.value.slice(0, 16))
const periodRange = computed(() =>
  timingRange(
    periodRows.value.flatMap((b) =>
      b.sides.flatMap((f) => (f === null ? [] : [f.middle - f.spread, f.middle + f.spread])),
    ),
    100,
    4,
  ),
)
const bx = (v: number) => {
  const { lo, hi } = periodRange.value
  return 60 + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (props.width - 90)
}

// Note by note, then and now.
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const perNote = computed(() => {
  const p = periods.value
  if (p === null) return []
  const then = new Map(p.before.notes.map((n) => [n.note, n.attack?.spread ?? null]))
  const notes = props.report.notes.slice(0, 48)
  // Names and bars only where they're clear of the one before.
  let nameTo = -Infinity
  let barTo = -Infinity
  let bar = NaN
  return notes.map((n, i) => {
    const x = X0 + 14 + (i / Math.max(1, notes.length - 1)) * (W.value - 28)
    const named = x >= nameTo
    if (named) nameTo = x + 18
    const barNamed = n.barStart && n.bar !== bar && x >= barTo
    if (barNamed) {
      bar = n.bar
      barTo = x + 40
    }
    return {
      note: n,
      x,
      named,
      barNamed,
      a: then.get(n.index) ?? null,
      c: p.after.notes.find((f) => f.note === n.index)?.attack?.spread ?? null,
    }
  })
})
const nMax = computed(() =>
  niceTop(Math.max(100, ...perNote.value.flatMap((p) => [p.a ?? 0, p.c ?? 0]))),
)
const ny = (v: number) => 128 - (v / nMax.value) * 120

// The tempo it holds at, over time.
const holdLine = computed(() => {
  const list = props.report.holdsOverTime
  const t0 = list[0]?.at ?? 0
  const t1 = list[list.length - 1]?.at ?? 1
  return list.map((p) => ({
    x: X0 + 8 + ((p.at - t0) / Math.max(1, t1 - t0)) * (W.value - 16),
    v: p.tempoPercent,
  }))
})
const holdLo = computed(() => Math.min(...holdLine.value.map((p) => p.v)) - 5)
const holdHi = computed(() => Math.max(...holdLine.value.map((p) => p.v)) + 5)
const hly = (v: number) =>
  120 - ((v - holdLo.value) / Math.max(1, holdHi.value - holdLo.value)) * 110

// Loops that weren't measured.
/** Room for a date under each, where that fits; else thin bars with the first and last date. */
const DATE_W = 52
const dated = computed(() => inRange.value.length * DATE_W <= W.value)
const pitch = computed(() =>
  dated.value ? DATE_W : Math.max(3, Math.min(29, (W.value - 10) / inRange.value.length)),
)
const bw = computed(() => Math.max(2, Math.min(26, pitch.value - 3)))
const barX = (i: number) => X0 + i * pitch.value + (dated.value ? (DATE_W - bw.value) / 2 : 0)
const maxLoops = computed(() =>
  Math.max(1, ...inRange.value.map((s) => s.kept + s.below + s.unclear)),
)
const by = (n: number) => (n / maxLoops.value) * 108

// Every measure at once.
const SMALL: readonly {
  readonly name: string
  readonly key: MeasureId
  readonly unit: string
  readonly sign: '±' | ''
}[] = [
  { name: 'Attack spread', key: 'attackSpread', unit: 'ms', sign: '±' },
  { name: 'Attack, middle', key: 'attack', unit: 'ms', sign: '' },
  { name: 'Release, middle', key: 'release', unit: 'ms', sign: '' },
  { name: 'Tempo evenness', key: 'tempoVariation', unit: '%', sign: '±' },
]
const smallCount = computed(() => SMALL.length + loudnessRows.value.length)
const cw = computed(() => (props.phone ? props.width : props.width / smallCount.value - 12))
const small = computed(() =>
  [...SMALL, ...loudnessRows.value].flatMap(({ name, key, unit, sign }) => {
    const v = props.report.overSessions.flatMap((s) =>
      s.values[key] === null ? [] : [s.values[key] as number],
    )
    // One session is a figure, not a line over time.
    if (v.length < 2) return []
    const lo = Math.min(...v, 0)
    const hi = Math.max(...v, 0)
    const y = (q: number) => 60 - ((q - lo) / Math.max(1, hi - lo)) * 50
    const end = v[v.length - 1] as number
    const d = v.map((q, i) => ({
      x: 4 + (i / Math.max(1, v.length - 1)) * (cw.value - 12),
      y: y(q),
    }))
    return [{ name, zero: y(0), d, end: measureText(end, unit, sign), tip: d[d.length - 1] }]
  }),
)

const named = (s: typeof primary.value) => (s === null ? null : `${nameOf(s)}, ${tempoText.value}`)
const words = computed(() =>
  overTimeWords(props.kind, props.lens, props.report, {
    isBroken: new Set(points.value.map((p) => p.session)).size > 1,
    primary: named(primary.value) ?? '',
    before: named(before.value),
    best: best.value === null ? null : nameOf(best.value),
    sides: periodNames.value,
    isInNotes: [perNote.value.some((p) => p.a !== null), perNote.value.some((p) => p.c !== null)],
    isToday: isToday(inRange.value[inRange.value.length - 1]?.at ?? 0),
  }),
)
/** A side of the comparison without a dot: said, as its key would have no mark in the chart. */
const tooFew = computed(() =>
  periodNames.value.filter((_, i) => perNote.value.every((p) => (i ? p.c : p.a) === null)),
)
/** Nothing drawn yet: the sentence and the key wait too, and this says why. */
const emptyText = computed((): string | null => {
  const word = props.report.phrases ? 'phrases' : 'loops'
  const times = inPhrases('times through', props.report.phrases)
  const none = `This session has no tempo with three measured ${times}.`
  const isOff = filter.value.tempoPercent === null
  const isAlone = filter.value.range === 'none'
  const pick = 'Choose a time range above to compare with.'
  switch (props.kind) {
    case 'line':
      return allValues.value.length > 0 ? null : `Not measured in any of these ${word} yet.`
    case 'best':
      return rows.value.length > 0
        ? null
        : `Nothing to compare: this session has no tempo with three measured ${times}.`
    case 'period':
    case 'pernote':
      if (periods.value !== null) return null
      if (isOff) return none
      return isAlone
        ? pick
        : `Shows once there are at least three earlier ${times} at ${tempoText.value} in the time range.`
    case 'holdline':
      return props.report.weeks >= 3 && holdLine.value.length > 1
        ? null
        : 'Shows once the time range has three different weeks with a tempo held.'
    case 'small':
      if (small.value.length > 0) return null
      if (isOff) return none
      return isAlone
        ? pick
        : `Shows once the time range has another session with three measured ${times} at ${tempoText.value}.`
    case 'holds':
      return holds.value.tempi.length > 0 ? null : `Not measured in any of these ${word} yet.`
    default:
      return null
  }
})
</script>

<template>
  <div class="over-time" :data-testid="`over-time-${kind}`">
    <p v-if="emptyText !== null" class="empty">{{ emptyText }}</p>
    <p v-else class="what">{{ words.what }}</p>

    <template v-if="emptyText !== null" />
    <svg v-else-if="kind === 'line'" :width="width" height="206">
      <g v-for="a in yAxis" :key="a">
        <line :x1="X0" :x2="width - 8" :y1="y1(a)" :y2="y1(a)" class="grid" />
        <text :x="X0 - 6" :y="y1(a) + 4" text-anchor="end" class="ax">
          {{ axisText(a) }}
        </text>
      </g>
      <g v-for="l in lines" :key="l.key" :data-measure="l.key">
        <template v-for="(part, i) in l.parts" :key="i">
          <path
            :d="line(part.map((p) => ({ x: p.x, y: y1(p.v) })))"
            class="ln"
            :style="{ stroke: l.colour }"
            :stroke-dasharray="l.dash"
          />
          <circle
            v-for="(p, j) in part"
            :key="j"
            :cx="p.x"
            :cy="y1(p.v)"
            :r="pointR"
            class="pt"
            :class="{ other: !p.chosen, tiny: pointR < 4 }"
            :style="p.chosen ? { fill: l.colour } : { stroke: l.colour }"
            data-testid="loop-point"
            :data-chosen="p.chosen"
          />
        </template>
      </g>
      <text v-for="v in lastValues" :key="v.key" :x="v.x" :y="v.y" class="val">
        {{ measureText(v.v, unit, sign) }}
      </text>
      <text x="0" y="136" class="ax">Tempo</text>
      <text
        v-for="t in [...new Set([tLo, tHi])]"
        :key="t"
        :x="X0 - 6"
        :y="ty(t) + 4"
        text-anchor="end"
        class="ax"
      >
        {{ Math.round(t) }}%
      </text>
      <path :d="tempoPath" class="tempo" />
      <text :x="X0" y="201" class="ax">{{ DAY_MONTH.format(firstAt) }}</text>
      <text
        v-if="DAY_MONTH.format(firstAt) !== DAY_MONTH.format(lastAt)"
        :x="width - 8"
        y="201"
        text-anchor="end"
        class="ax"
      >
        {{ DAY_MONTH.format(lastAt) }}
      </text>
    </svg>

    <div v-else-if="kind === 'best'">
      <svg :width="width" :height="rows.length * 42 + 2">
        <g v-for="(r, i) in rows" :key="r.name" :transform="`translate(0 ${i * 42 + 14})`">
          <text x="0" y="4" class="tx">{{ r.name }}</text>
          <line :x1="RX" :x2="rx(r.max, r.max)" y1="0" y2="0" class="grid" />
          <text :x="RX" y="19" class="ax">{{ measureText(0, '', r.sign).replace('.0', '') }}</text>
          <text :x="rx(r.max, r.max)" y="19" text-anchor="end" class="ax" data-testid="scale-end">
            {{ r.sign }}{{ r.max }}
          </text>
          <template v-if="r.b !== null">
            <line
              :x1="rx(r.b, r.max)"
              :x2="rx(r.l, r.max)"
              y1="0"
              y2="0"
              stroke="#59637a"
              stroke-width="2"
            />
            <circle :cx="rx(r.b, r.max)" cy="0" r="4.5" class="then" />
          </template>
          <circle :cx="rx(r.l, r.max)" cy="0" r="5" class="pt" />
          <path
            v-if="r.t !== null"
            :d="`M${rx(r.t, r.max)},-8l6,8l-6,8l-6,-8z`"
            fill="none"
            stroke="#fff"
            stroke-width="1.5"
          />
          <text :x="width" y="4" text-anchor="end" class="val">
            {{ measureText(r.l, r.unit, r.sign) }}
          </text>
        </g>
      </svg>
    </div>

    <svg v-else-if="kind === 'holds'" :width="width" height="172">
      <rect
        :x="X0"
        :y="hy(holds.limitMs)"
        :width="W"
        :height="116 - hy(holds.limitMs)"
        class="ok"
      />
      <line
        :x1="X0"
        :x2="width - 14"
        :y1="hy(holds.limitMs)"
        :y2="hy(holds.limitMs)"
        class="zero"
      />
      <text v-for="a in holdAxis" :key="a" :x="X0 - 6" :y="hy(a) + 4" text-anchor="end" class="ax">
        ±{{ a }}
      </text>
      <g
        v-for="t in holds.tempi"
        :key="t.tempoPercent"
        data-testid="held-tempo"
        :data-chosen="t.tempoPercent === filter.tempoPercent"
      >
        <circle
          v-for="(v, i) in t.spreads"
          :key="i"
          :cx="hx(t.tempoPercent) + (((i * 7) % 9) - 4) * 1.6"
          :cy="hy(v)"
          r="3"
          :fill="menu.secondary"
          :opacity="t.tempoPercent === filter.tempoPercent ? 0.8 : 0.3"
        />
        <line
          :x1="hx(t.tempoPercent) - 13"
          :x2="hx(t.tempoPercent) + 13"
          :y1="hy(t.middle)"
          :y2="hy(t.middle)"
          stroke="#fff"
          stroke-width="2"
        />
        <text :x="hx(t.tempoPercent)" y="134" text-anchor="middle" class="ax">
          {{ t.tempoPercent }}%
        </text>
      </g>
      <text x="0" y="166" class="tx" data-testid="holds-at">
        <template v-if="holds.at !== null">
          Holds at
          <tspan class="strong">{{ holds.at }}%</tspan>
        </template>
        <template v-else>Not within your limit yet, at any tempo</template>
      </text>
    </svg>

    <div v-else-if="kind === 'period'">
      <svg v-if="periods" :width="width" :height="periodRows.length * PERIOD_ROW + 26">
        <g v-for="a in periodRange.ticks" :key="a">
          <line
            :x1="bx(a)"
            :x2="bx(a)"
            y1="4"
            :y2="periodRows.length * PERIOD_ROW + 4"
            :class="a ? 'grid' : 'zero'"
          />
          <text :x="bx(a)" :y="periodRows.length * PERIOD_ROW + 20" text-anchor="middle" class="ax">
            {{ a === 0 ? 'on time' : signedMs(a) }}
          </text>
        </g>
        <g
          v-for="(b, i) in periodRows"
          :key="b.bar"
          :transform="`translate(0 ${i * PERIOD_ROW + 14})`"
        >
          <text x="0" y="13" class="tx">Bar {{ b.bar }}</text>
          <g v-for="(f, j) in b.sides" :key="j">
            <template v-if="f">
              <line
                :x1="bx(f.middle - f.spread)"
                :x2="bx(f.middle + f.spread)"
                :y1="j * 14 + 2"
                :y2="j * 14 + 2"
                :stroke="j ? '#e8ecf4' : '#7d88a1'"
                stroke-width="6"
                stroke-linecap="round"
                :opacity="j ? 0.75 : 0.6"
              />
              <circle :cx="bx(f.middle)" :cy="j * 14 + 2" r="4" :fill="j ? '#fff' : '#b7c0d4'" />
            </template>
          </g>
        </g>
      </svg>
    </div>

    <div v-else-if="kind === 'pernote'">
      <svg v-if="periods" :width="width" height="166">
        <g v-for="a in [0, nMax / 2, nMax]" :key="a">
          <line :x1="X0" :x2="width - 8" :y1="ny(a)" :y2="ny(a)" class="grid" />
          <text :x="X0 - 6" :y="ny(a) + 4" text-anchor="end" class="ax">±{{ a }}</text>
        </g>
        <g v-for="p in perNote" :key="p.note.index">
          <line
            v-if="p.a !== null && p.c !== null"
            :x1="p.x"
            :x2="p.x"
            :y1="ny(p.a)"
            :y2="ny(p.c)"
            stroke="#59637a"
            stroke-width="2"
          />
          <circle v-if="p.a !== null" :cx="p.x" :cy="ny(p.a)" r="4" class="then" />
          <circle v-if="p.c !== null" :cx="p.x" :cy="ny(p.c)" r="4.5" class="pt" />
          <text v-if="p.named" :x="p.x" y="146" text-anchor="middle" class="ax">
            {{ NAMES[p.note.midi % 12] }}
          </text>
          <text v-if="p.barNamed" :x="p.x" y="161" text-anchor="middle" class="ax strong">
            bar {{ p.note.bar }}
          </text>
        </g>
      </svg>
    </div>

    <div v-else-if="kind === 'holdline'">
      <svg :width="width" height="150">
        <g v-for="a in [holdLo + 5, holdHi - 5]" :key="a">
          <line :x1="X0" :x2="width - 8" :y1="hly(a)" :y2="hly(a)" class="grid" />
          <text :x="X0 - 6" :y="hly(a) + 4" text-anchor="end" class="ax">{{ a }}%</text>
        </g>
        <path :d="line(holdLine.map((p) => ({ x: p.x, y: hly(p.v) })))" class="ln" />
        <circle v-for="p in holdLine" :key="p.x" :cx="p.x" :cy="hly(p.v)" r="4" class="pt" />
        <text :x="X0" y="140" class="ax">
          {{ DAY_MONTH.format(report.holdsOverTime[0]?.at ?? 0) }}
        </text>
        <text :x="width - 8" y="140" text-anchor="end" class="ax">
          {{ DAY_MONTH.format(report.holdsOverTime[report.holdsOverTime.length - 1]?.at ?? 0) }}
        </text>
      </svg>
    </div>

    <div v-else-if="kind === 'below'">
      <svg :width="width" height="140">
        <g v-for="(s, i) in inRange" :key="i">
          <rect
            :x="barX(i)"
            :y="118 - by(s.kept)"
            :width="bw"
            :height="by(s.kept)"
            rx="2"
            :fill="i === inRange.length - 1 && isToday(s.at) ? menu.primary : menu.secondary"
            opacity="0.85"
          />
          <rect
            v-if="s.below + s.unclear > 0"
            :x="barX(i) + 0.5"
            :y="116 - by(s.kept) - by(s.below + s.unclear)"
            :width="bw - 1"
            :height="by(s.below + s.unclear)"
            rx="2"
            fill="none"
            stroke="#a7b0c6"
          />
        </g>
        <text :x="X0 - 6" y="14" text-anchor="end" class="ax">{{ maxLoops }}</text>
        <text :x="X0 - 6" y="121" text-anchor="end" class="ax">0</text>
        <template v-if="dated">
          <text
            v-for="(s, i) in inRange"
            :key="`t${i}`"
            :x="barX(i) + bw / 2"
            y="136"
            text-anchor="middle"
            class="ax"
          >
            {{ sameDay ? TIME.format(s.at) : DAY_MONTH.format(s.at) }}
          </text>
        </template>
        <template v-else>
          <text :x="X0" y="136" class="ax">{{ DAY_MONTH.format(inRange[0]?.at ?? 0) }}</text>
          <text :x="X0 + inRange.length * pitch" y="136" text-anchor="end" class="ax">
            {{ DAY_MONTH.format(inRange[inRange.length - 1]?.at ?? 0) }}
          </text>
        </template>
      </svg>
    </div>

    <div v-else class="small" :style="phone ? {} : { '--count': smallCount }">
      <div v-for="s in small" :key="s.name">
        <p>{{ s.name }}</p>
        <svg :width="cw" height="70">
          <line x1="0" :x2="cw" :y1="s.zero" :y2="s.zero" class="grid" />
          <path :d="line(s.d)" class="ln" />
          <circle v-if="s.tip" :cx="s.tip.x" :cy="s.tip.y" r="4" class="pt" />
        </svg>
        <b>{{ s.end }}</b>
      </div>
    </div>

    <template v-if="emptyText === null">
      <ChartKey :items="words.key" :note="words.note" :data-testid="`${kind}-key`" />
      <p v-if="kind === 'pernote' && tooFew.length > 0" class="aside">
        {{ tooFew.join(' and ') }}: no note pressed often enough to tell.
      </p>
      <p v-if="kind === 'best' && !best" class="aside">
        No earlier session with three measured {{ inPhrases('times through', report.phrases) }} at
        {{ tempoText }}.
      </p>
    </template>
  </div>
</template>

<style scoped>
svg {
  display: block;
  overflow: visible;
}
.grid {
  stroke: rgb(255 255 255 / 8%);
}
.zero {
  stroke: rgb(255 255 255 / 34%);
}
.ax {
  fill: var(--text-3);
  font-size: 10.5px;
}
.ax.strong {
  fill: var(--text-2);
}
.tx {
  fill: var(--text-2);
  font-size: 12.5px;
}
.val {
  fill: #fff;
  font-size: 13px;
}
.tx .strong {
  fill: #fff;
  font-size: 18px;
}
.ln {
  fill: none;
  stroke: var(--secondary);
  stroke-width: 2px;
  stroke-linejoin: round;
}
.pt {
  fill: var(--secondary);
  stroke: #0a0f1e;
  stroke-width: 2px;
}
/* A full edge would leave nothing of it. */
.pt.tiny {
  stroke-width: 0;
}
/* Hollow: at another tempo than the chosen one. */
.pt.other {
  fill: #0a0f1e;
  stroke-width: 1.2px;
}
.then {
  fill: #0a0f1e;
  stroke: #a7b0c6;
  stroke-width: 1.8px;
}
.tempo {
  fill: none;
  stroke: #a7b0c6;
  stroke-width: 1.5px;
}
.ok {
  fill: rgb(var(--secondary-rgb) / 8%);
}
.empty {
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
}
.what {
  margin: 0 0 8px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.45;
}
.aside {
  margin: 0;
  color: var(--text-3);
  font-size: 12px;
}
.small {
  display: grid;
  /* One under the other on a phone. */
  grid-template-columns: repeat(var(--count, 1), minmax(0, 1fr));
  gap: 12px;
}
.small p {
  margin: 0 0 4px;
  color: var(--text-2);
  font-size: 12px;
}
.small b {
  font-weight: 500;
  font-size: 13px;
}
</style>
