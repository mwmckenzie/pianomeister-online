<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'

import type { PassageReport } from '@/core/analysis/PassageReport'
import type { TimeThrough } from '@/core/listenBack/TimeThrough'
import { timeThroughText } from '@/core/analysis/timeThroughText'

import IconButton from '../components/IconButton.vue'
import type { AnalysisPlace } from './AnalysisPlace'
import { dayTime } from './dayTime'
import { rowKey } from './rowKey'

/**
 * Each time through of the primary session and the time range, at every tempo, newest first. Every
 * one can be listened back to in the player (milestone 20), whatever could be made of it.
 */
const props = defineProps<{
  readonly report: PassageReport
  readonly phone: boolean
  /** Come back from listening to one: the list as it was, focus on that one's button. */
  readonly place?: Pick<AnalysisPlace, 'listScroll' | 'row'> | null
}>()
const emit = defineEmits<{ listen: [time: TimeThrough, listScroll: number] }>()

const list = useTemplateRef<HTMLElement>('list')
onMounted(() => {
  const { place } = props
  if (!place || list.value === null) return
  list.value.scrollTop = place.listScroll
  for (const button of list.value.querySelectorAll<HTMLElement>('[data-row]')) {
    if (button.dataset.row === place.row) button.focus({ preventScroll: true })
  }
})

const times = computed(() => {
  const { filter, sessions } = props.report
  return [...filter.compared, filter.primary]
    .flatMap((i) => sessions[i]?.cells ?? [])
    .reverse()
    .map((cell) => ({
      ...cell,
      row: rowKey(cell),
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
    <div ref="list" class="list" data-testid="analysis-times-list">
      <div class="time heads" aria-hidden="true">
        <span class="play" />
        <template v-if="phone"
          ><span class="when">When · Tempo</span><span class="start">Start · Then</span></template
        >
        <template v-else>
          <span>When</span><span>Tempo</span><span>Start</span><span>Then</span>
        </template>
      </div>
      <div
        v-for="t in times"
        :key="t.row"
        class="time"
        :class="{ other: t.isOther }"
        data-testid="analysis-time"
        :data-result="t.result"
      >
        <IconButton
          class="play"
          icon="play"
          size="sm"
          :label="`Listen back to the time through of ${dayTime(t.at)} at ${Math.round(t.tempoPercent)}%`"
          :data-row="t.row"
          data-testid="listen-back-play"
          @click="emit('listen', t, list?.scrollTop ?? 0)"
        />
        <span class="when">{{ dayTime(t.at) }}</span>
        <span class="tempo">{{ Math.round(t.tempoPercent) }}%</span>
        <span v-if="'instead' in t.text" class="instead">{{ t.text.instead }}</span>
        <template v-else>
          <span class="start">Started {{ t.text.start }}</span>
          <span class="then">{{ t.text.drift }}</span>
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
/*
 * About ten rows, then it scrolls under its headings. What scrolls is cut at its edges: the buttons'
 * focus ring has room on the left (outside the column, so nothing moves), under the headings and
 * below the last row, also when a key brings a row into view.
 */
.list {
  --ring: 4px;
  max-height: calc(350px + 2 * var(--ring));
  margin-left: calc(-1 * var(--ring));
  padding: 0 0 var(--ring) var(--ring);
  overflow-y: auto;
  scroll-padding: calc(32px + var(--ring)) 0 var(--ring);
}
/* One line each: listen back, when, tempo, how it started, what became of the tempo. */
.time {
  display: grid;
  grid-template-columns: max(32px, var(--target-min)) 96px 44px minmax(120px, 190px) 1fr;
  column-gap: 14px;
  align-items: center;
  min-height: 32px;
  color: var(--text-2);
  font-size: 13px;
}
.time.heads {
  position: sticky;
  top: 0;
  z-index: 1;
  /* Over the ring's room too: a row's ring passes under the headings with its row. */
  margin: 0 0 var(--ring) calc(-1 * var(--ring));
  padding-left: var(--ring);
  background: var(--bg);
  color: var(--text-3);
  font-size: 12px;
}
.time.other > * {
  opacity: 0.55;
}
.tempo {
  color: var(--text-1);
}
.instead {
  grid-column: 4 / -1;
}
/* Two lines each: when over tempo, how it started over what became of the tempo. */
.phone .list {
  max-height: calc(440px + 2 * var(--ring));
}
.phone .time {
  grid-template: 'play when start' 'play tempo then' / max(44px, var(--target-min)) 84px minmax(
      0,
      1fr
    );
  column-gap: 8px;
  padding: 6px 8px 6px 0;
  line-height: 1.35;
}
.phone .time > * {
  align-self: start;
}
/* The button is the tooltip's child, so it has no scope of its own. */
.phone .time > :deep(.play) {
  grid-area: play;
  align-self: center;
}
.phone .when {
  grid-area: when;
}
.phone .tempo {
  grid-area: tempo;
}
.phone .start {
  grid-area: start;
}
.phone .then {
  grid-area: then;
}
.phone .instead {
  grid-area: 1 / 3 / 3 / 4;
  align-self: center;
}
.phone .time.heads {
  padding-left: var(--ring);
  grid-template-areas: 'play when start';
}
.note {
  margin: 6px 0 0;
  color: var(--text-3);
  font-size: 12px;
}
</style>
