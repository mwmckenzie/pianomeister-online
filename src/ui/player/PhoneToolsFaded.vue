<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue'
import type { ToolsState } from './ToolsState'

/**
 * The practice tools drawer faded (milestone 13, decision 3; board phone-land-tools-faded):
 * playing, once the play controls auto-hide, the drawer's card, labels and other rows fade and
 * Tempo − value +, Loop and Metronome stay, in one row where the transport was (it fades with the
 * controls). Round 3, option B: in landscape that's the top band on the bpm's line, so they keep
 * clear of the protected zone; the board drew them beside and under the tools button.
 * Icons only, their colour the state; each keeps a full touch target, 8 px apart.
 */
defineProps<{ readonly state: ToolsState }>()
const emit = defineEmits<{ loop: []; tempoStep: [direction: -1 | 1]; metronome: [] }>()
</script>

<template>
  <!-- Touches here don't wake the controls (useIdleHide listens on the window): the tempo, loop
       and metronome change mid-song and the drawer stays faded. -->
  <div
    class="faded-tools"
    role="toolbar"
    aria-label="Practice tools"
    data-testid="tools-faded"
    @pointerdown.stop
    @pointermove.stop
    @touchstart.stop
  >
    <AppIcon name="tempo" :size="20" class="tempo-icon" />
    <button
      type="button"
      class="step"
      aria-label="Tempo down"
      data-testid="faded-tempo-down"
      @click="emit('tempoStep', -1)"
    >
      −
    </button>
    <span class="percent" :class="{ on: state.tempoPercent !== 100 }"
      >{{ state.tempoPercent }} %</span
    >
    <button
      type="button"
      class="step"
      aria-label="Tempo up"
      data-testid="faded-tempo-up"
      @click="emit('tempoStep', 1)"
    >
      +
    </button>
    <button
      type="button"
      class="icon-only"
      :class="{ on: state.loopOn, secondary: true }"
      :aria-label="`Loop · ${state.loopValue}`"
      :aria-pressed="state.loopOn"
      data-testid="faded-loop"
      @click="emit('loop')"
    >
      <AppIcon name="loop" :size="22" />
    </button>
    <button
      type="button"
      class="icon-only"
      :class="{ on: state.metronomeOn }"
      :aria-label="`Metronome · ${state.metronomeValue}`"
      :aria-pressed="state.metronomeOn"
      data-testid="faded-metronome"
      @click="emit('metronome')"
    >
      <AppIcon name="metronome" :size="22" />
    </button>
  </div>
</template>

<style scoped>
.faded-tools {
  display: flex;
  align-items: center;
  gap: 8px;
  filter: var(--icon-shadow-hud);
}

.step,
.icon-only {
  display: grid;
  flex-shrink: 0;
  width: var(--target-min);
  height: var(--target-min);
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: rgb(232 236 246 / 85%);
  font: inherit;
  font-size: var(--text-lg);
  cursor: pointer;
}

.step {
  border: 1px solid rgb(255 255 255 / 10%);
  background: rgb(5 7 15 / 55%);
}

.icon-only.on {
  color: var(--primary);
}

.icon-only.on.secondary {
  color: var(--secondary);
}

.percent {
  min-width: 4ch;
  color: var(--text-1);
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;
  text-align: center;
  text-shadow: var(--text-shadow-hud);
}

.percent.on {
  color: var(--primary);
}

.tempo-icon {
  color: rgb(232 236 246 / 85%);
}

.step:focus-visible,
.icon-only:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
