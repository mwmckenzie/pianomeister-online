<script setup lang="ts">
import { computed } from 'vue'

import { CALIBRATION } from '@/core/input/CALIBRATION'
import { noteName } from '@/core/noteName'

/** What to do while calibrating, and how far it is: in the HUD's place, off the highway. */
const props = defineProps<{
  readonly landed: number
  /** Two lines along the top band (a phone held sideways), not a column beside the highway. */
  readonly band?: boolean
}>()

const { practice, counted, midi } = CALIBRATION
const status = computed(() =>
  props.landed <= practice
    ? `Practice ${props.landed} of ${practice}`
    : `Counting ${props.landed - practice} of ${counted}`,
)
</script>

<template>
  <section
    class="calibration-hud"
    :class="{ band }"
    aria-label="Calibrate"
    data-testid="calibration-running"
  >
    <h1 class="title">Calibrate</h1>
    <p class="text">
      Press {{ noteName(midi) }} as each note reaches the line. Each one clicks as it lands.
    </p>
    <p class="status" data-testid="calibration-status" :data-landed="landed">{{ status }}</p>
    <span class="dots" aria-hidden="true">
      <span
        v-for="n in practice + counted"
        :key="n"
        class="dot"
        :class="{ on: n <= landed, count: n > practice, first: n === practice + 1 }"
      />
    </span>
  </section>
</template>

<style scoped>
.calibration-hud {
  width: min(210px, 100%);
  color: var(--text-1);
  text-shadow: var(--text-shadow-hud);
}

.title {
  margin: 0 0 var(--space-2);
  font-size: var(--text-lg);
  font-weight: var(--weight-medium);
}

.text,
.status {
  margin: 0 0 var(--space-3);
  color: var(--text-2);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.status {
  margin-bottom: var(--space-2);
  color: var(--text-1);
}

.dots {
  display: flex;
  align-items: center;
  gap: 6px;
}

.dot {
  box-sizing: border-box;
  width: 8px;
  height: 8px;
  border: 1.5px solid var(--border-strong);
  border-radius: 50%;
}

.dot.count {
  width: 10px;
  height: 10px;
}

.dot.first {
  margin-left: 8px;
}

.dot.on {
  border-color: var(--text-3);
  background: var(--text-3);
}

.dot.on.count {
  border-color: var(--primary);
  background: var(--primary);
}

.band {
  display: grid;
  grid-template-columns: auto auto auto;
  align-items: center;
  justify-content: start;
  gap: 0 var(--space-3);
  width: auto;
}

.band > * {
  margin: 0;
  line-height: 20px;
  white-space: nowrap;
}

.band .title {
  font-size: var(--text-base);
}

.band .text {
  grid-row: 2;
  grid-column: 1 / -1;
}

.band .status {
  min-width: 92px;
}
</style>
