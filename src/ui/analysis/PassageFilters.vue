<script setup lang="ts">
import { computed, ref } from 'vue'

import { ENOUGH } from '@/core/analysis/ENOUGH'
import type { PassageFilter } from '@/core/analysis/PassageFilter'
import type { PassageReport } from '@/core/analysis/PassageReport'

import AppIcon from '../components/AppIcon.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import { COMPARE_RANGES } from './COMPARE_RANGES'
import { compareRangeText } from './compareRangeText'
import { dayTime } from './dayTime'
import { sessionName } from './sessionName'
import { timesThrough } from './timesThrough'

/** Which session, tempo and comparison the page shows (milestone 19), right under its chart. */
const props = defineProps<{
  readonly report: PassageReport
  readonly phone: boolean
}>()
const emit = defineEmits<{
  /** Only what was picked: the page shown may be one pick behind. */
  change: [picked: Partial<PassageFilter>]
}>()

/** The newest sessions have a button of their own; the others are in the list. */
const NEWEST = 4

const open = defineModel<boolean>('open', { default: true })
const listed = ref(false)
const filter = computed(() => props.report.filter)
const sessions = computed(() => props.report.sessions)
const primaryAt = computed(() => sessions.value[filter.value.primary]?.at ?? 0)
const newestFirst = computed(() => sessions.value.map((s, i) => ({ ...s, i })).reverse())

const sessionOptions = computed(() => {
  const newest = newestFirst.value.slice(0, NEWEST)
  const primary = newestFirst.value.find((s) => s.i === filter.value.primary)
  return [...newest, ...(primary === undefined || newest.includes(primary) ? [] : [primary])].map(
    (s) => ({ value: String(s.at), label: sessionName(s.at, sessions.value) }),
  )
})
const tempoOptions = computed(() =>
  (sessions.value[filter.value.primary]?.tempi ?? []).map(({ tempoPercent, measured }) => {
    const few = measured < ENOUGH.loops
    return {
      value: String(tempoPercent),
      label: `${Math.round(tempoPercent)}% · ${measured}${few ? ' (too few)' : ''}`,
      disabled: few,
    }
  }),
)
const tempiText = (s: PassageReport['sessions'][number]) =>
  s.tempi.map((t) => `${Math.round(t.tempoPercent)}%`).join(', ')
const count = computed(() => {
  const n = filter.value.compared.length
  return `${n} earlier session${n === 1 ? '' : 's'}`
})
const summary = computed(() => {
  const { tempoPercent, range } = filter.value
  const tempo = tempoPercent === null ? ' · nothing to measure' : ` at ${Math.round(tempoPercent)}%`
  return `${dayTime(primaryAt.value)}${tempo} · compared with ${compareRangeText(range)}`
})
const help = computed(() => {
  const times = timesThrough(2, props.report.phrases, 'measured').slice(2)
  return `Tempo: the tempos this session played, with its ${times}. A tempo needs ${ENOUGH.loops}. Compare with: earlier sessions at the same tempo only.`
})

/** Another session starts from its own most measured tempo. */
function pickSession(at: number): void {
  listed.value = false
  emit('change', { primaryAt: at, tempoPercent: null })
}
</script>

<template>
  <section class="filters" :class="{ phone }" data-testid="passage-filters">
    <button class="toggle" :aria-expanded="open" data-testid="filters-toggle" @click="open = !open">
      <AppIcon name="chevronRight" :size="16" class="chevron" :class="{ open }" />
      <span class="section-caps">Session, comparison and tempo</span>
      <span v-if="!open" class="summary" data-testid="filters-summary">{{ summary }}</span>
    </button>
    <template v-if="open">
      <div class="row">
        <span class="label">Session</span>
        <SegmentedControl
          :model-value="String(primaryAt)"
          :options="sessionOptions"
          label="Session"
          data-testid="filter-session"
          @update:model-value="(at) => pickSession(Number(at))"
        >
          <button
            v-if="sessions.length > NEWEST"
            type="button"
            :aria-expanded="listed"
            data-testid="filter-list-toggle"
            @click="listed = !listed"
          >
            Pick a session… ({{ sessions.length }})
          </button>
        </SegmentedControl>
      </div>
      <div v-if="listed" class="list" tabindex="-1" data-testid="filter-list">
        <button
          v-for="s in newestFirst"
          :key="s.at"
          :aria-pressed="s.i === filter.primary"
          @click="pickSession(s.at)"
        >
          <span>{{ dayTime(s.at) }}</span>
          <span>{{ timesThrough(s.cells.length, report.phrases) }}</span>
          <span>{{ tempiText(s) }}</span>
        </button>
      </div>
      <div class="row">
        <span class="label">Tempo</span>
        <SegmentedControl
          :model-value="String(filter.tempoPercent)"
          :options="tempoOptions"
          label="Tempo"
          data-testid="filter-tempo"
          @update:model-value="(tempo) => emit('change', { tempoPercent: Number(tempo) })"
        />
      </div>
      <div class="row">
        <span class="label">Compare with</span>
        <SegmentedControl
          :model-value="filter.range"
          :options="COMPARE_RANGES"
          label="Compare with"
          data-testid="filter-compare"
          @update:model-value="(range) => emit('change', { range })"
        />
        <span v-if="filter.range !== 'none'" class="aside" data-testid="filter-count">{{
          count
        }}</span>
      </div>
      <p class="help">{{ help }}</p>
    </template>
  </section>
</template>

<style scoped>
.filters {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--divider);
}
.toggle {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-height: max(36px, var(--target-min));
  padding: 0;
  border: 0;
  background: none;
  color: var(--text-3);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.toggle:hover {
  color: var(--text-1);
}
.chevron {
  transition: transform var(--dur-fast);
}
.chevron.open {
  transform: rotate(90deg);
}
.summary {
  font-size: 13px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
}
.label {
  width: 96px;
  color: var(--text-2);
  font-size: 13px;
}
.phone .label {
  width: 100%;
}
.aside,
.help {
  margin: 0;
  color: var(--text-3);
  font-size: 12px;
  line-height: 1.5;
}
.list {
  max-width: 560px;
  max-height: 240px;
  margin-left: 110px;
  overflow-y: auto;
}
.phone .list {
  margin-left: 0;
}
.list button {
  display: grid;
  grid-template-columns: 110px 120px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  width: 100%;
  min-height: max(36px, var(--target-min));
  padding: 4px 8px;
  border: 0;
  border-top: 1px solid var(--divider);
  background: none;
  color: var(--text-2);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.list button:hover {
  background: rgb(255 255 255 / 3%);
}
.list button[aria-pressed='true'] {
  color: var(--text-1);
  font-weight: 500;
}
</style>
