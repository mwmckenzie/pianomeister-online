<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'

import { CALIBRATION } from '@/core/input/CALIBRATION'

import AppButton from '../components/AppButton.vue'
import { useMidiStore } from '../stores/midiStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useCalibration } from './useCalibration'

/** Measures the input offset: tap along with the metronome (milestone 17). */
const midi = useMidiStore()
const settings = useSettingsStore()
const { click, result, start, cancel } = useCalibration()

// On a phone it opens taller than the button was, partly under the footer.
const running = useTemplateRef<HTMLElement>('running')
watch(
  () => click.value !== null,
  async (on) => {
    await nextTick()
    if (on) running.value?.scrollIntoView({ block: 'nearest' })
  },
)

const silent = computed(() => {
  const { master, metronomeVolume } = settings.settings.audio
  return master === 0 || metronomeVolume === 0
})

const line = computed(() => {
  const found = result.value
  if (found !== null && !found.ok) {
    if (found.reason === 'missed') return 'Not every click got a tap. Try again, one key per click.'
    if (found.reason === 'range') return 'Your taps were too far from the clicks. Try again.'
    return `Your taps were uneven, by up to ${found.spreadMs} ms. Try again: ${CALIBRATION.maxSpreadMs} ms or less works.`
  }
  if (silent.value)
    return 'You need to hear the clicks: turn the volume and the metronome up in Audio.'
  const last = midi.calibrated
  const measured = last === null ? '' : ` Last: ${last.offsetMs} ms, spread ±${last.spreadMs} ms.`
  return `Tap along with ${CALIBRATION.clicks} clicks to measure it.${measured}`
})
</script>

<template>
  <div
    v-if="click !== null"
    ref="running"
    class="running"
    data-testid="calibration-running"
    :data-click="click"
  >
    <span class="dots" aria-hidden="true">
      <span
        v-for="n in CALIBRATION.clicks"
        :key="n"
        class="dot"
        :class="{ on: n <= click, count: n > CALIBRATION.ignored }"
      />
    </span>
    <p class="text" role="status">Tap any key with each click.</p>
    <AppButton data-testid="calibration-cancel" @click="cancel">Cancel</AppButton>
  </div>
  <div v-else class="row">
    <p
      class="text"
      :class="{ failed: result !== null && !result.ok }"
      role="status"
      data-testid="calibration-line"
    >
      {{ line }}
    </p>
    <AppButton :disabled="!midi.connected || silent" data-testid="calibrate" @click="start">
      {{ result !== null && !result.ok ? 'Try again' : 'Calibrate…' }}
    </AppButton>
  </div>
</template>

<style scoped>
.row,
.running {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  min-height: 44px;
}

.running {
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--field);
}

/* Wide enough for a line of words, else the button goes under it (a phone). */
.text {
  flex: 1 1 220px;
  margin: 0;
  color: var(--text-3);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.text.failed,
.running .text {
  color: var(--text-1);
}

.dots {
  display: flex;
  gap: 8px;
}

.dot {
  width: 10px;
  height: 10px;
  border: 1.5px solid var(--border-strong);
  border-radius: 50%;
}

.dot.on {
  border-color: var(--text-3);
  background: var(--text-3);
}

.dot.on.count {
  border-color: var(--primary);
  background: var(--primary);
}
</style>
