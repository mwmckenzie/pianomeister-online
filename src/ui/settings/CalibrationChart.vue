<script setup lang="ts">
import { computed } from 'vue'

import { CALIBRATION } from '@/core/input/CALIBRATION'
import type { CalibrationResult } from '@/core/input/calibrate'

/** Each counted press of a calibration, early or late against its note. */
const props = defineProps<{ readonly result: CalibrationResult }>()

/** ms at either end of the axis: wider only when a press was further off. */
const reach = computed(() =>
  Math.max(120, ...props.result.pressesMs.map((ms) => (ms === null ? 0 : Math.abs(ms)))),
)
/** A delay's place across the row, in percent, with room for the outermost dot. */
const place = (ms: number) => 50 + (ms / reach.value) * 46

/** How far apart the presses may be: around their middle. */
const band = computed(() => {
  const middle = props.result.middleMs
  if (middle === null) return null
  const from = Math.max(0, place(middle - CALIBRATION.maxSpreadMs))
  const to = Math.min(100, place(middle + CALIBRATION.maxSpreadMs))
  return { left: `${from}%`, width: `${to - from}%` }
})

function text(ms: number | null): string {
  if (ms === null) return 'no press'
  return `${ms > 0 ? '+' : ms < 0 ? '−' : ''}${Math.abs(ms)} ms`
}
</script>

<template>
  <div class="chart" data-testid="calibration-chart">
    <div class="row" aria-hidden="true">
      <span class="axis"
        ><span>early</span><span class="note">the note</span><span>late</span></span
      >
    </div>
    <ol>
      <li
        v-for="(ms, i) in result.pressesMs"
        :key="i"
        class="row"
        :class="{ out: i === result.leftOut || ms === null }"
        data-testid="calibration-press"
      >
        <span>Note {{ i + 1 }}</span>
        <span class="lane" aria-hidden="true">
          <span v-if="band !== null" class="band" :style="band" />
          <span class="zero" />
          <span v-if="ms !== null" class="dot" :style="{ left: `${place(ms)}%` }" />
        </span>
        <span class="value">
          {{ text(ms) }}<span v-if="i === result.leftOut" class="visually-hidden">, left out</span>
        </span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.chart {
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--field);
  color: var(--text-3);
  font-size: var(--text-xs);
}

ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 62px;
  align-items: center;
  height: 20px;
}

.axis {
  display: grid;
  grid-column: 2;
  grid-template-columns: 1fr auto 1fr;
}

.axis > :last-child {
  text-align: right;
}

.note {
  color: var(--text-2);
}

.lane {
  position: relative;
  height: 100%;
  background: linear-gradient(var(--border), var(--border)) center / 100% 1px no-repeat;
}

.band,
.zero {
  position: absolute;
  top: 0;
  bottom: 0;
}

.band {
  background: color-mix(in srgb, var(--primary) 13%, transparent);
}

.zero {
  left: calc(50% - 1px);
  width: 2px;
  background: var(--text-3);
}

.dot {
  position: absolute;
  top: calc(50% - 5px);
  box-sizing: border-box;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border: 2px solid var(--primary);
  border-radius: 50%;
  background: var(--primary);
}

.out .dot {
  border-color: var(--text-3);
  background: transparent;
}

.value {
  color: var(--text-1);
  text-align: right;
}

.out .value {
  color: var(--text-3);
}
</style>
