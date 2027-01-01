<script setup lang="ts">
import { computed } from 'vue'

import type { PassageReport } from '@/core/analysis/PassageReport'
import { timeThroughText } from '@/core/analysis/timeThroughText'

import { dayTime } from './dayTime'

/** Each time through of the primary session and the time range, at every tempo, newest first. */
const props = defineProps<{
  readonly report: PassageReport
  readonly phone: boolean
}>()

const times = computed(() => {
  const { filter, sessions } = props.report
  return [...filter.compared, filter.primary]
    .flatMap((i) => sessions[i]?.cells ?? [])
    .reverse()
    .map((cell) => ({
      ...cell,
      text: timeThroughText(cell),
      isOther: filter.tempoPercent !== null && cell.tempoPercent !== filter.tempoPercent,
    }))
})
const note = computed(() => {
  const { tempoPercent } = props.report.filter
  const dimmed = tempoPercent === null ? '' : ` Dimmed: not at ${Math.round(tempoPercent)}%.`
  return `Newest first, every tempo.${dimmed}`
})
</script>

<template>
  <section class="times" :class="{ phone }" data-testid="analysis-times">
    <h2 class="section-caps">This session and the time range, each time through</h2>
    <div class="list">
      <div class="time heads" aria-hidden="true">
        <span>When</span><span>Tempo</span><span>Start</span><span>Then</span>
      </div>
      <div
        v-for="t in times"
        :key="t.at"
        class="time"
        :class="{ other: t.isOther }"
        data-testid="analysis-time"
        :data-result="t.result"
      >
        <span>{{ dayTime(t.at) }}</span>
        <span class="tempo">{{ Math.round(t.tempoPercent) }}%</span>
        <span v-if="'instead' in t.text" class="instead">{{ t.text.instead }}</span>
        <template v-else>
          <span>Started {{ t.text.start }}</span>
          <span>{{ t.text.drift }}</span>
        </template>
      </div>
    </div>
    <p class="note">{{ note }}</p>
  </section>
</template>

<style scoped>
.times {
  padding-top: 14px;
  border-top: 1px solid var(--divider);
}
h2 {
  margin: 0 0 8px;
}
/* About ten rows, then it scrolls under its headings. */
.list {
  max-height: 312px;
  overflow-y: auto;
}
/* One line each: when, tempo, how it started, what became of the tempo. */
.time {
  display: grid;
  grid-template-columns: 110px 44px minmax(120px, 190px) 1fr;
  gap: 14px;
  align-items: center;
  min-height: 28px;
  color: var(--text-2);
  font-size: 13px;
}
.time.heads {
  position: sticky;
  top: 0;
  background: var(--bg);
  color: var(--text-3);
  font-size: 12px;
}
.time.other > span {
  opacity: 0.55;
}
.tempo {
  color: var(--text-1);
}
.instead {
  grid-column: 3 / -1;
}
.phone .list {
  max-height: 440px;
}
.phone .time {
  grid-template-columns: 84px 38px minmax(0, 1fr) minmax(0, 1.2fr);
  gap: 8px;
  padding: 5px 8px 5px 0;
  line-height: 1.35;
}
.note {
  margin: 6px 0 0;
  color: var(--text-3);
  font-size: 12px;
}
</style>
