<script setup lang="ts">
import { computed } from 'vue'

import { tempoSliderRange } from '@/core/practice/tempoSliderRange'

import AppButton from '../components/AppButton.vue'
import SliderField from '../components/SliderField.vue'
import { usePracticeStore } from '../stores/practiceStore'
import { useSettingsStore } from '../stores/settingsStore'

/**
 * Playback options' Tempo section (milestone 11 Phase 1d; it was the tempo popover): the tempo
 * slider, one tempo step to 200% of the song's tempo (brief decision 81). Tempo is practice
 * state, not a setting, so it resets by button: to the loaded bookmark's tempo, or 100% for
 * Full song (decision 69).
 */
defineProps<{ readonly currentBpm: number }>()
const tempoPercent = defineModel<number>('tempoPercent', { required: true })
const practice = usePracticeStore()
const settings = useSettingsStore()
/** The Practice tab's tempo step (decision 81), with 100% always on the slider's grid. */
const slider = computed(() => tempoSliderRange(settings.settings.practice.tempoStep))
const resetTo = computed(() => practice.saved.tempoPercent)
</script>

<template>
  <section class="tempo-section" aria-label="Tempo" data-section="tempo">
    <h3 class="section-caps">Tempo</h3>
    <div class="head">
      <span class="label">Tempo</span>
      <output class="value-out" data-testid="tempo-out">{{ tempoPercent }}%</output>
    </div>
    <SliderField
      v-model="tempoPercent"
      :min="slider.min"
      :max="slider.max"
      :step="slider.step"
      label="Tempo percent"
      :value-text="`${tempoPercent}%`"
      data-testid="tempo-slider"
    />
    <div class="foot">
      <span class="hint">{{ currentBpm.toFixed(0) }} bpm now</span>
      <AppButton
        variant="text"
        size="sm"
        icon="reset"
        :disabled="tempoPercent === resetTo"
        data-testid="tempo-reset"
        @click="tempoPercent = resetTo"
      >
        Reset to {{ resetTo }}%
      </AppButton>
    </div>
  </section>
</template>

<style scoped>
.tempo-section {
  display: grid;
  gap: var(--space-2);
  padding: 14px 0 16px;
  border-bottom: 1px solid var(--divider);
}

.head,
.foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.label,
.value-out {
  font-size: var(--text-md);
}

.value-out {
  color: var(--text-strong);
}

.hint {
  color: var(--text-3);
  font-size: var(--text-sm);
}
</style>
