<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'

import { CALIBRATION } from '@/core/input/CALIBRATION'
import { noteName } from '@/core/noteName'

import AppButton from '../components/AppButton.vue'
import { useCalibrationStore } from '../stores/calibrationStore'
import { useMidiStore } from '../stores/midiStore'
import CalibrationChart from './CalibrationChart.vue'

/** Starts a calibration on the highway, and shows what it measured (milestone 17). */
const midi = useMidiStore()
const calibration = useCalibrationStore()
// Closing the tab is done with it. (It closes for a run too, before there is a result.)
onBeforeUnmount(() => (calibration.result = null))

const line = computed(() => {
  const found = calibration.result
  if (found === null) {
    const last = midi.calibrated
    const measured = last === null ? '' : ` Last: ${last.offsetMs} ms, spread ±${last.spreadMs} ms.`
    return `Press ${noteName(CALIBRATION.midi)} along with notes on the highway to measure it.${measured}`
  }
  if (found.ok) {
    const out =
      found.leftOut === null ? '' : ` Note ${found.leftOut + 1} was furthest off and left out.`
    return `Set to ${found.offsetMs} ms, spread ±${found.spreadMs} ms.${out}`
  }
  const same = "The offset hasn't changed."
  if (found.reason === 'missed') return `Not every note got a press. ${same}`
  if (found.reason === 'range') return `Your presses were too far from the notes. ${same}`
  return `Your presses were uneven, by up to ${found.spreadMs} ms. ${same} ${CALIBRATION.maxSpreadMs} ms or less works.`
})
const button = computed(() => {
  if (calibration.result === null) return 'Calibrate…'
  return calibration.result.ok ? 'Calibrate again' : 'Try again'
})
</script>

<template>
  <CalibrationChart v-if="calibration.result !== null" :result="calibration.result" class="chart" />
  <div class="row">
    <p
      class="text"
      :class="{ failed: calibration.result?.ok === false }"
      role="status"
      data-testid="calibration-line"
    >
      {{ line }}
    </p>
    <AppButton :disabled="!midi.connected" data-testid="calibrate" @click="calibration.request()">
      {{ button }}
    </AppButton>
  </div>
</template>

<style scoped>
.chart {
  margin: var(--space-2) 0;
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  min-height: 44px;
}

/* Wide enough for a line of words, else the button goes under it (a phone). */
.text {
  flex: 1 1 220px;
  margin: 0;
  color: var(--text-3);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.text.failed {
  color: var(--text-1);
}
</style>
