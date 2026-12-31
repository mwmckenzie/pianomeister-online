<script setup lang="ts">
import { computed } from 'vue'

import type { MeasureId } from '@/core/analysis/MeasureId'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { measureText } from './measureText'
import { niceTop } from './niceTop'
import type { OverTimeKind } from './OverTimeKind'
import { sessionName } from './sessionName'
import { signedMs } from './signedMs'
import { timingRange } from './timingRange'
import { useMenuColours } from './useMenuColours'

/**
 * One of the passage page's views over time (milestone 18, round 1's catalogue), drawn from the
 * worker's figures. Lines go session by session from the third session with enough loops, loop by
 * loop before that.
 */
const props = defineProps<{
  readonly kind: OverTimeKind
  readonly report: PassageReport
  readonly measure: MeasureId
  readonly unit: string
  readonly sign: '±' | ''
  readonly width: number
  readonly phone: boolean
}>()

const menu = useMenuColours()
/** Today's, in the Primary colour, as Home and Stats mark today. */
const isToday = (at: number) => new Date(at).toDateString() === new Date().toDateString()
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const DAY_TIME = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

const sessions = computed(() => props.report.sessions)
const enough = computed(() =>
  sessions.value.flatMap((s, i) => (s.values[props.measure] === null ? [] : [{ ...s, i }])),
)
/** Fewer than three sessions to draw: loop by loop. */
const byLoop = computed(() => enough.value.length < 3)
const X0 = 44
const W = computed(() => props.width - X0 - 14)
const line = (p: readonly { x: number; y: number }[]) =>
  p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join('')
const sameDay = computed(() => {
  const first = sessions.value[0]?.at ?? 0
  const last = sessions.value[sessions.value.length - 1]?.at ?? 0
  return DAY_MONTH.format(first) === DAY_MONTH.format(last)
})
const sessionLabel = (at: number, i: number) =>
  i === 0 || !sameDay.value ? DAY_TIME.format(at) : TIME.format(at)

// The measure over time, with the tempo under it.
const points = computed(() => {
  if (!byLoop.value) {
    const list = enough.value
    const t0 = list[0]?.at ?? 0
    const t1 = list[list.length - 1]?.at ?? 1
    return list.map((s) => ({
      x: X0 + 8 + ((s.at - t0) / Math.max(1, t1 - t0)) * (W.value - 16),
      v: s.values[props.measure] as number,
      session: s.i,
      tempo: s.tempoPercent,
    }))
  }
  const loops = props.report.loops.filter((l) => l.values[props.measure] !== null)
  return loops.map((l, i) => ({
    x: X0 + 8 + (i / Math.max(1, loops.length - 1)) * (W.value - 16),
    v: l.values[props.measure] as number,
    session: l.session,
    tempo: l.tempoPercent,
  }))
})
const vMax = computed(() => niceTop(Math.max(1, ...points.value.map((p) => p.v))))
const vMin = computed(() => -niceTop(Math.max(0, ...points.value.map((p) => -p.v))) || 0)
const axisText = (v: number) =>
  v === 0 ? `${props.sign}0` : measureText(Math.abs(v) >= 2 ? Math.round(v) : v, '', props.sign)
const y1 = (v: number) => 116 - ((v - vMin.value) / Math.max(1e-9, vMax.value - vMin.value)) * 110
const yAxis = computed(() => [vMin.value, (vMin.value + vMax.value) / 2, vMax.value])
const tempi = computed(() => points.value.map((p) => p.tempo))
const tLo = computed(() => Math.min(...tempi.value))
const tHi = computed(() => Math.max(...tempi.value))
const ty = (v: number) =>
  176 - ((v - tLo.value) / Math.max(1, tHi.value - tLo.value)) * (tLo.value === tHi.value ? 0 : 24)
const groups = computed(() =>
  [...new Set(points.value.map((p) => p.session))].map((s) =>
    points.value.filter((p) => p.session === s),
  ),
)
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
const lastPoint = computed(() => points.value[points.value.length - 1])
/** Its value goes on the side the line doesn't come from. */
const valueY = computed(() => {
  const last = lastPoint.value
  if (last === undefined) return 0
  const before = groups.value[groups.value.length - 1]?.at(-2)
  return y1(last.v) + (before !== undefined && before.v > last.v ? 19 : -10)
})
const firstAt = computed(() => enough.value[0]?.at ?? sessions.value[0]?.at ?? 0)
const lastAt = computed(
  () =>
    enough.value[enough.value.length - 1]?.at ?? sessions.value[sessions.value.length - 1]?.at ?? 0,
)

// The last session against the one before and the best.
const at = (i: number | null) => (i === null ? null : (sessions.value[i] ?? null))
const last = computed(() => at(props.report.compare.last))
const before = computed(() => at(props.report.compare.before))
const best = computed(() => at(props.report.compare.best))
const ROWS: readonly {
  readonly name: string
  readonly key: MeasureId
  readonly unit: string
  readonly sign: '±' | ''
}[] = [
  { name: 'Attack spread', key: 'attackSpread', unit: 'ms', sign: '±' },
  { name: 'Release, early', key: 'release', unit: 'ms', sign: '' },
  { name: 'Tempo evenness', key: 'tempoVariation', unit: '%', sign: '±' },
  { name: 'Loudness evenness', key: 'loudnessSpread', unit: '', sign: '±' },
]
const rows = computed(() =>
  ROWS.flatMap((r) => {
    const value = (s: typeof last.value) => {
      const v = s?.values[r.key]
      if (v === null || v === undefined) return null
      // Releases: how early, the usual way to be off; held over reads as 0 here.
      return r.key === 'release' ? Math.max(0, -v) : Math.abs(v)
    }
    const l = value(last.value)
    if (l === null) return []
    const b = value(before.value)
    const t = value(best.value)
    // To the data, with room to its right: at the very edge a dot would look cut off.
    return [{ ...r, l, b, t, max: niceTop(Math.max(l, b ?? 0, t ?? 0, 0.4) * 1.2) }]
  }),
)
const RX = 130
const rx = (v: number, max: number) => RX + (v / max) * (props.width - RX - 74)
const nameOf = (s: { readonly at: number }) => sessionName(s.at, sessions.value)
/** The last session is one that counts: a newer one with too few loops is left out. */
const lastIsNewest = computed(() => props.report.compare.last === sessions.value.length - 1)

// The tempo it holds at.
const holds = computed(() => props.report.holds)
const hLo = computed(() => Math.min(...holds.value.tempi.map((t) => t.tempoPercent)) - 8)
const hHi = computed(() => Math.max(...holds.value.tempi.map((t) => t.tempoPercent)) + 8)
const hx = (t: number) => X0 + ((t - hLo.value) / Math.max(1, hHi.value - hLo.value)) * W.value
const hMax = computed(() =>
  niceTop(Math.max(100, holds.value.limitMs * 2, ...holds.value.tempi.flatMap((t) => t.spreads))),
)
const hy = (v: number) => 116 - (Math.min(hMax.value, v) / hMax.value) * 110
/** The limit has its own label on its line: on the axis only where it's clear of the others. */
const holdAxis = computed(() => {
  const { limitMs } = holds.value
  const clear = [0, hMax.value].every((a) => Math.abs(hy(a) - hy(limitMs)) >= 14)
  return [0, ...(clear ? [limitMs] : []), Math.round(hMax.value)]
})

// A period against an earlier one.
const periods = computed(() => props.report.periods)
const periodNames = computed((): readonly [string, string] => {
  const p = periods.value
  if (p === null) return ['', '']
  if (p.kind === 'month') return ['The 30 days before', 'Last 30 days']
  return [
    `${nameOf(p.before)}, ${Math.round(p.before.tempoPercent)}%`,
    `${nameOf(p.after)}, ${Math.round(p.after.tempoPercent)}%`,
  ]
})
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
const dated = computed(() => sessions.value.length * DATE_W <= W.value)
const pitch = computed(() =>
  dated.value ? DATE_W : Math.max(3, Math.min(29, (W.value - 10) / sessions.value.length)),
)
const bw = computed(() => Math.max(2, Math.min(26, pitch.value - 3)))
const barX = (i: number) => X0 + i * pitch.value + (dated.value ? (DATE_W - bw.value) / 2 : 0)
const maxLoops = computed(() =>
  Math.max(1, ...sessions.value.map((s) => s.kept + s.below + s.unclear)),
)
const by = (n: number) => (n / maxLoops.value) * 108

// Every measure at once.
const SMALL: readonly { readonly name: string; readonly key: MeasureId; readonly unit: string }[] =
  [
    { name: 'Attack spread', key: 'attackSpread', unit: 'ms' },
    { name: 'Attack, middle', key: 'attack', unit: 'ms' },
    { name: 'Release, middle', key: 'release', unit: 'ms' },
    { name: 'Tempo evenness', key: 'tempoVariation', unit: '%' },
    { name: 'Loudness evenness', key: 'loudnessSpread', unit: '' },
  ]
const cw = computed(() => (props.phone ? props.width : props.width / 5 - 12))
const small = computed(() =>
  SMALL.flatMap(({ name, key, unit }) => {
    const v = sessions.value.flatMap((s) =>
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
    return [{ name, zero: y(0), d, end: measureText(end, unit), tip: d[d.length - 1] }]
  }),
)
</script>

<template>
  <div class="over-time" :data-testid="`over-time-${kind}`">
    <p v-if="kind === 'line' && points.length === 0" class="empty">
      Not measured in any of these {{ report.phrases ? 'phrases' : 'loops' }} yet.
    </p>
    <svg v-else-if="kind === 'line'" :width="width" height="206">
      <g v-for="a in yAxis" :key="a">
        <line :x1="X0" :x2="width - 8" :y1="y1(a)" :y2="y1(a)" class="grid" />
        <text :x="X0 - 6" :y="y1(a) + 4" text-anchor="end" class="ax">
          {{ axisText(a) }}
        </text>
      </g>
      <g v-for="(g, i) in groups" :key="i">
        <path :d="line(g.map((p) => ({ x: p.x, y: y1(p.v) })))" class="ln" />
        <circle v-for="(p, j) in g" :key="j" :cx="p.x" :cy="y1(p.v)" r="4" class="pt" />
        <text v-if="byLoop && g[0]" :x="g[0].x" y="201" class="ax">
          {{ sessionLabel(sessions[g[0].session]?.at ?? 0, i) }}
        </text>
      </g>
      <text v-if="lastPoint" :x="lastPoint.x" :y="valueY" text-anchor="end" class="val">
        {{ measureText(lastPoint.v, unit, sign) }}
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
      <template v-if="!byLoop">
        <text :x="X0" y="201" class="ax">{{ DAY_MONTH.format(firstAt) }}</text>
        <text :x="width - 8" y="201" text-anchor="end" class="ax">
          {{ DAY_MONTH.format(lastAt) }}
        </text>
      </template>
    </svg>

    <div v-else-if="kind === 'best'">
      <p v-if="rows.length === 0" class="empty">
        Shows once there is a session of at least three
        {{ report.phrases ? 'phrases' : 'loops' }}.
      </p>
      <svg v-else :width="width" :height="rows.length * 42 + 2">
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
      <p v-if="last" class="key" data-testid="best-key">
        <i class="f" />{{ lastIsNewest ? 'last, ' : '' }}{{ nameOf(last) }},
        {{ Math.round(last.tempoPercent) }}%
        <template v-if="before">
          <i class="h" />the one before, {{ nameOf(before) }},
          {{ Math.round(before.tempoPercent) }}%
        </template>
        <template v-if="best">
          <i class="d" />best at {{ Math.round(last.tempoPercent) }}% or faster,
          {{ nameOf(best) }}
        </template>
        <template v-else>
          <br />No earlier session at {{ Math.round(last.tempoPercent) }}% or faster, so no best to
          compare with yet.
        </template>
      </p>
    </div>

    <svg v-else-if="kind === 'holds'" :width="width" height="190">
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
      <text :x="width - 16" :y="hy(holds.limitMs) - 5" text-anchor="end" class="ax">
        limit ±{{ holds.limitMs }} ms
      </text>
      <text v-for="a in holdAxis" :key="a" :x="X0 - 6" :y="hy(a) + 4" text-anchor="end" class="ax">
        ±{{ a }}
      </text>
      <g v-for="t in holds.tempi" :key="t.tempoPercent">
        <circle
          v-for="(v, i) in t.spreads"
          :key="i"
          :cx="hx(t.tempoPercent) + (((i * 7) % 9) - 4) * 1.6"
          :cy="hy(v)"
          r="3"
          :fill="menu.secondary"
          opacity="0.45"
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
      <text x="0" y="184" class="ax">
        The highest tempo where the middle loop is within your limit.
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
      <p v-if="periods" class="key">
        <i class="g" />{{ periodNames[0] }} <i class="w" />{{ periodNames[1] }}<br />Bar: how far
        the middle half of your presses reaches either side. Dot: the middle one.
      </p>
      <p v-else class="empty">Shows once there are two sessions of at least three loops.</p>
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
      <p v-if="periods" class="key">
        <i class="h" />{{ periodNames[0] }} <i class="f" />{{ periodNames[1] }} · attack spread,
        lower is steadier
      </p>
      <p v-else class="empty">Shows once there are two sessions of at least three loops.</p>
    </div>

    <div v-else-if="kind === 'holdline'">
      <svg v-if="report.weeks >= 3 && holdLine.length > 1" :width="width" height="150">
        <g v-for="a in [holdLo + 5, holdHi - 5]" :key="a">
          <line :x1="X0" :x2="width - 8" :y1="hly(a)" :y2="hly(a)" class="grid" />
          <text :x="X0 - 6" :y="hly(a) + 4" text-anchor="end" class="ax">{{ a }}%</text>
        </g>
        <path :d="line(holdLine.map((p) => ({ x: p.x, y: hly(p.v) })))" class="ln" />
        <circle v-for="p in holdLine" :key="p.x" :cx="p.x" :cy="hly(p.v)" r="4" class="pt" />
        <text :x="X0" y="140" class="ax">
          {{ DAY_MONTH.format(report.holdsOverTime[0]?.at ?? 0) }}
        </text>
        <text :x="width - 8" y="140" text-anchor="end" class="ax">this week</text>
      </svg>
      <p v-else class="empty">Shows once you've practised this in three different weeks.</p>
    </div>

    <div v-else-if="kind === 'below'">
      <svg :width="width" height="140">
        <g v-for="(s, i) in sessions" :key="i">
          <rect
            :x="barX(i)"
            :y="118 - by(s.kept)"
            :width="bw"
            :height="by(s.kept)"
            rx="2"
            :fill="i === sessions.length - 1 && isToday(s.at) ? menu.primary : menu.secondary"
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
            v-for="(s, i) in sessions"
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
          <text :x="X0" y="136" class="ax">{{ DAY_MONTH.format(sessions[0]?.at ?? 0) }}</text>
          <text :x="X0 + sessions.length * pitch" y="136" text-anchor="end" class="ax">
            {{ DAY_MONTH.format(sessions[sessions.length - 1]?.at ?? 0) }}
          </text>
        </template>
      </svg>
      <p class="key"><i class="s" />measured <i class="o" />not measured</p>
    </div>

    <p v-else-if="small.length === 0" class="empty">
      Shows once there are two sessions of at least three loops.
    </p>
    <div v-else class="small" :class="{ phone }">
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
.key {
  margin: 4px 0 0;
  color: var(--text-3);
  font-size: 11.5px;
  line-height: 1.6;
}
.key i {
  display: inline-block;
  width: 9px;
  height: 9px;
  margin: 0 5px 0 8px;
  border-radius: 50%;
}
.key i:first-child {
  margin-left: 0;
}
.f,
.s {
  background: var(--secondary);
}
/* The later period, where position means early or late: white, not a colour (Matt, round 5). */
.w {
  background: #e8ecf4;
}
.g {
  background: #7d88a1;
}
.h {
  border: 1.8px solid #a7b0c6;
}
.key .d {
  border: 1.5px solid #fff;
  border-radius: 0;
  rotate: 45deg;
  scale: 0.85;
}
.key .s,
.key .o {
  border-radius: 2px;
}
.o {
  border: 1px solid #a7b0c6;
}
.small {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}
.small.phone {
  grid-template-columns: minmax(0, 1fr);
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
