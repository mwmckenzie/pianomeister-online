<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'

import type { AnalysisNote } from '@/core/analysis/AnalysisSong'
import type { Figure } from '@/core/analysis/Figure'
import type { GroupFigures } from '@/core/analysis/GroupFigures'
import type { LoopAnalysis } from '@/core/analysis/LoopAnalysis'
import { measureBars } from '@/core/analysis/measureBars'
import { measureGroup } from '@/core/analysis/measureGroup'
import { measureLoop } from '@/core/analysis/measureLoop'
import { measureNotes } from '@/core/analysis/measureNotes'
import type { Passage } from '@/core/analysis/Passage'
import { passageKey } from '@/core/analysis/passageKey'
import { noteName } from '@/core/noteName'
import { practisedIn } from '@/core/play/practisedIn'

import { type AnalysedSong, useAnalysisStore } from '../stores/analysisStore'

/**
 * The measures as plain tables, on the debug page only (milestone 18, round 3): what the analysis
 * page will draw, to check figures by.
 */
const props = defineProps<{ readonly songId: string }>()
const analysis = useAnalysisStore()

const found = shallowRef<AnalysedSong | null>(null)
const busy = ref(false)
const error = ref('')
const tookMs = ref(0)
const picked = ref('')

async function run(): Promise<void> {
  busy.value = true
  error.value = ''
  const start = performance.now()
  try {
    found.value = await analysis.analyse(props.songId)
    tookMs.value = Math.round(performance.now() - start)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

interface Row {
  readonly key: string
  readonly name: string
  readonly passage: Passage
  readonly loops: readonly LoopAnalysis[]
  readonly below: number
  readonly unclear: number
}
const passages = computed<readonly Row[]>(() => {
  const rows = new Map<string, Row>()
  for (const { take, analysis: own } of found.value?.takes ?? []) {
    const passage = { songId: take.songId, loop: take.loop, hands: practisedIn(take) }
    const key = passageKey(passage)
    const bars = take.loop === null ? 'Full song' : `Bars ${take.loop.startBar}–${take.loop.endBar}`
    const before = rows.get(key)
    rows.set(key, {
      key,
      name: `${bars}, ${passage.hands}`,
      passage,
      loops: [...(before?.loops ?? []), ...own.loops],
      below: (before?.below ?? 0) + own.times.filter((t) => t.result === 'below').length,
      unclear: (before?.unclear ?? 0) + own.times.filter((t) => t.result === 'unclear').length,
    })
  }
  return [...rows.values()]
})
const shown = computed(
  () => passages.value.find((p) => p.key === picked.value) ?? passages.value[0],
)

const details = computed(() => {
  const song = found.value?.song
  const row = shown.value
  if (song === undefined || row === undefined || row.loops.length === 0) return null
  const { hands, loop } = row.passage
  const bars = loop ?? { startBar: song.barMap.firstBar, endBar: song.barMap.barCount }
  const rules = analysis.rules
  const loops = row.loops.map((l) => ({ loop: l, figures: measureLoop(l, song, rules) }))
  return {
    loops,
    all: measureGroup(loops.map((l) => l.figures)),
    bars: measureBars(row.loops, song, bars, hands, rules),
    notes: measureNotes(row.loops, song, bars, hands, rules).map((n) => ({
      ...n,
      written: song.notes[n.note] as AnalysisNote,
    })),
  }
})

const n1 = (v: number | null | undefined): string =>
  v === null || v === undefined ? '–' : v.toFixed(1)
const fig = (f: Figure | null): string => (f === null ? '–' : `${n1(f.middle)} ±${n1(f.spread)}`)
const GROUP: readonly (readonly [keyof GroupFigures, string])[] = [
  ['attack', 'Attack, ms'],
  ['attackSpread', 'Attack spread, ms'],
  ['release', 'Release, ms'],
  ['tempoAverage', 'Tempo, %'],
  ['tempoVariation', 'Tempo variation, %'],
  ['tempoDrift', 'Tempo drift, %'],
  ['loudness', 'Loudness'],
  ['loudnessSpread', 'Loudness spread'],
  ['shapeSpread', 'Off the song’s shape'],
  ['together', 'Left after right, ms'],
  ['chords', 'Chords, ms'],
  ['pedalChanges', 'Pedal changes'],
  ['pedalUpMs', 'Pedal up, ms'],
  ['pedalSounding', 'Sounding under the pedal'],
]
</script>

<template>
  <section data-testid="debug-analysis">
    <h2>Analysis</h2>
    <button type="button" :disabled="busy" data-testid="analyse" @click="run">
      {{ busy ? 'Analysing…' : 'Analyse this song’s takes' }}
    </button>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="found">
      <p data-testid="analysis-took">
        {{ found.takes.length }} takes in {{ tookMs }} ms. Takes recorded without a calibration
        aren't in it.
      </p>
      <label v-if="passages.length > 0">
        Passage
        <select v-model="picked" data-testid="analysis-passage">
          <option v-for="p in passages" :key="p.key" :value="p.key">
            {{ p.name }}: {{ p.loops.length }} measured, {{ p.below }} below, {{ p.unclear }} not
            lined up
          </option>
        </select>
      </label>
      <template v-if="details">
        <h3>All loops</h3>
        <table v-if="details.all" data-testid="analysis-all">
          <tbody>
            <tr v-for="[key, label] in GROUP" :key="key">
              <th>{{ label }}</th>
              <td>{{ n1(details.all[key] as number | null) }}</td>
            </tr>
          </tbody>
        </table>
        <h3>Loop by loop</h3>
        <table data-testid="analysis-loops">
          <thead>
            <tr>
              <th>Bars</th>
              <th>Tempo set</th>
              <th>Played</th>
              <th>Attack</th>
              <th>Release</th>
              <th>In time / early (pedal) / held</th>
              <th>Tempo</th>
              <th>Variation</th>
              <th>Start, ms</th>
              <th>Drift</th>
              <th>Loudness</th>
              <th>Left after right</th>
              <th>Chords</th>
              <th>Pedal changes</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="({ loop, figures: f }, i) in details.loops" :key="i">
              <td>{{ loop.startBar }}–{{ loop.endBar }}</td>
              <td>{{ loop.tempoPercent }}%</td>
              <td>{{ loop.notes.length }}</td>
              <td>{{ fig(f.attack) }}</td>
              <td>{{ fig(f.release) }}</td>
              <td>
                {{ f.releases.inTime }} / {{ f.releases.early }} ({{ f.releases.earlyPedalled }}) /
                {{ f.releases.heldOver }}
              </td>
              <td>{{ n1(f.tempo?.average) }}</td>
              <td>{{ n1(f.tempo?.variation) }}</td>
              <td>{{ n1(f.tempo?.startMs) }}</td>
              <td>{{ n1(f.tempo?.drift) }}</td>
              <td>{{ fig(f.loudness) }}</td>
              <td>{{ fig(f.together) }}</td>
              <td>{{ fig(f.chords) }}</td>
              <td>{{ f.pedal.changes }}</td>
            </tr>
          </tbody>
        </table>
        <h3>Bar by bar</h3>
        <table data-testid="analysis-bars">
          <thead>
            <tr>
              <th>Bar</th>
              <th>Hand</th>
              <th>Not played</th>
              <th>Extra per loop</th>
              <th>Attack</th>
              <th>Release</th>
              <th>Tempo</th>
              <th>Loudness</th>
              <th>Left after right</th>
              <th>Chords</th>
              <th>Pedal changed in</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in details.bars" :key="`${b.bar}${b.hand}`">
              <td>{{ b.bar }}</td>
              <td>{{ b.hand ?? 'all' }}</td>
              <td>{{ Math.round(b.notPlayed * 100) }}%</td>
              <td>{{ n1(b.extra) }}</td>
              <td v-if="!b.enough" colspan="6">not enough to measure</td>
              <template v-else>
                <td>{{ fig(b.attack) }}</td>
                <td>{{ fig(b.release) }}</td>
                <td>{{ fig(b.tempo) }}</td>
                <td>{{ fig(b.loudness) }}</td>
                <td>{{ fig(b.together) }}</td>
                <td>{{ fig(b.chords) }}</td>
              </template>
              <td>{{ b.pedalChanged }}</td>
            </tr>
          </tbody>
        </table>
        <h3>Note by note</h3>
        <table data-testid="analysis-notes">
          <thead>
            <tr>
              <th>Bar</th>
              <th>Beat</th>
              <th>Note</th>
              <th>Played</th>
              <th>Attack</th>
              <th>Release</th>
              <th>Tempo from here</th>
              <th>Loudness</th>
              <th>Left after right</th>
              <th>In its chord</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="n in details.notes" :key="n.note">
              <td>{{ n.written.bar }}</td>
              <td>{{ n.written.beat.toFixed(2) }}</td>
              <td>{{ noteName(n.written.midi) }}</td>
              <td>{{ n.played }} of {{ n.loops }}</td>
              <td>{{ fig(n.attack) }}</td>
              <td>{{ fig(n.release) }}</td>
              <td>{{ fig(n.tempo) }}</td>
              <td>{{ fig(n.loudness) }}</td>
              <td>{{ fig(n.together) }}</td>
              <td>{{ fig(n.inChord) }}</td>
            </tr>
          </tbody>
        </table>
      </template>
    </template>
  </section>
</template>

<style scoped>
button,
select {
  color: #111;
}

table {
  border-collapse: collapse;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

th,
td {
  padding: 2px 10px 2px 0;
  border-bottom: 1px solid rgb(128 128 128 / 30%);
  text-align: left;
  white-space: nowrap;
}

section {
  overflow-x: auto;
}
</style>
