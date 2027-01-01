<script setup lang="ts">
import { computed } from 'vue'

import type { PassageReport } from '@/core/analysis/PassageReport'

import ChartKey from './ChartKey.vue'
import { dayTime } from './dayTime'
import { sessionsKey } from './sessionsKey'

/** Every session of the passage, newest first. Clicking one makes the page about it. */
const props = defineProps<{
  readonly report: PassageReport
  readonly phone: boolean
}>()
const emit = defineEmits<{ pick: [at: number] }>()

type Session = PassageReport['sessions'][number]
const sessions = computed(() => {
  const { filter } = props.report
  const compared = new Set(filter.compared)
  return props.report.sessions
    .map((s, i) => ({
      ...s,
      role: i === filter.primary ? 'primary' : compared.has(i) ? 'compared' : '',
    }))
    .reverse()
})
function tempoSpan({ tempi }: Session): string {
  const [first, ...rest] = tempi.map((t) => Math.round(t.tempoPercent))
  const last = rest[rest.length - 1]
  return last === undefined ? `${first}%` : `${first}–${last}%`
}
function countsOf(s: Session): string {
  const parts = [`${s.kept} measured`]
  if (s.below > 0) parts.push(`${s.below} too short`)
  if (s.unclear > 0) parts.push(`${s.unclear} not lined up`)
  return parts.join(', ')
}
const key = computed(() =>
  sessionsKey(
    sessions.value.flatMap((s) => s.cells),
    props.report.phrases,
  ),
)
const cellOpacity = (spread: number | null) =>
  spread === null ? 0.4 : Math.max(0.25, 1.1 - spread / 90)
</script>

<template>
  <section class="sessions" :class="{ phone }">
    <h2 class="section-caps">Sessions</h2>
    <div class="list">
      <button
        v-for="s in sessions"
        :key="s.at"
        class="session"
        :aria-pressed="s.role === 'primary'"
        data-testid="analysis-session"
        @click="emit('pick', s.at)"
      >
        <span class="when">{{ dayTime(s.at) }}</span>
        <span class="role">{{ s.role }}</span>
        <span class="tempo">{{ tempoSpan(s) }}</span>
        <span class="cells">
          <i
            v-for="(c, i) in s.cells"
            :key="i"
            :class="c.result === 'measured' ? 'kept' : 'not'"
            :style="c.result === 'measured' ? { opacity: cellOpacity(c.spread) } : {}"
          />
        </span>
        <span class="counts">{{ countsOf(s) }}</span>
      </button>
    </div>
    <ChartKey
      :items="key"
      note="Click a session to make it the primary."
      data-testid="sessions-key"
    />
  </section>
</template>

<style scoped>
.sessions {
  padding-top: 14px;
  border-top: 1px solid var(--divider);
}
h2 {
  margin: 0 0 12px;
}
.list {
  max-height: 360px;
  overflow-y: auto;
}
.session {
  display: grid;
  grid-template-columns: 110px 70px 64px minmax(0, 1fr) auto;
  gap: 4px 14px;
  align-items: center;
  width: 100%;
  min-height: max(34px, var(--target-min));
  padding: 4px 10px 4px 0;
  border: 0;
  background: none;
  color: var(--text-2);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.session:hover {
  background: rgb(255 255 255 / 3%);
}
.session[aria-pressed='true'] .when {
  color: var(--text-1);
  font-weight: 500;
}
.role {
  color: var(--text-3);
  font-size: 12px;
}
.tempo {
  color: var(--text-1);
}
.counts {
  color: var(--text-3);
  text-align: right;
}
.cells {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}
.cells i {
  width: 11px;
  height: 11px;
  border-radius: 3px;
}
.cells .kept {
  background: var(--secondary);
}
.cells .not {
  border: 1px solid #7d88a1;
}
/* The boxes and the counts under the date: side by side they don't fit. */
.phone .session {
  grid-template-columns: 90px 64px minmax(0, 1fr);
  padding: 8px 8px 8px 0;
}
.phone .cells {
  grid-column: 1 / 3;
}
.phone .cells i {
  width: 7px;
  height: 7px;
}
.phone .tempo {
  text-align: right;
}
</style>
