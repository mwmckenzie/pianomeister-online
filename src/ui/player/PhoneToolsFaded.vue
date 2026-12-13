<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue'
import type { ToolsState } from './ToolsState'

/**
 * The practice tools drawer faded (milestone 13, decision 3; board phone-land-tools-faded):
 * playing, once the play controls auto-hide, the drawer's card, labels and other rows fade and
 * these stay around its round button: Tempo − value + to its left, Loop and Metronome under it.
 * Icons only, their colour the state; each keeps a full touch target.
 */
defineProps<{ readonly state: ToolsState }>()
const emit = defineEmits<{ loop: []; tempoStep: [direction: -1 | 1]; metronome: [] }>()
</script>

<template>
  <!-- Touches here don't wake the controls (useIdleHide listens on the window): the tempo, loop
       and metronome change mid-song and the drawer stays faded. -->
  <div
    class="faded-tools"
    data-testid="tools-faded"
    @pointerdown.stop
    @pointermove.stop
    @touchstart.stop
  >
    <div class="tempo" role="group" aria-label="Tempo">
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
      <AppIcon name="tempo" :size="22" class="tempo-icon" />
    </div>
    <div class="column">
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
  </div>
</template>

<style scoped>
/* Around the 44 px round button: the tempo row to its left, the column under it. */
.faded-tools {
  position: absolute;
  top: 0;
  right: 0;
  pointer-events: none;
}

.faded-tools > * {
  pointer-events: auto;
}

.tempo {
  position: absolute;
  top: 0;
  right: calc(var(--target-min) + 8px);
  display: flex;
  align-items: center;
  gap: 6px;
  filter: var(--icon-shadow-hud);
}

.column {
  position: absolute;
  top: calc(var(--target-min) + 4px);
  right: 0;
  display: flex;
  flex-direction: column;
}

.step,
.icon-only {
  display: grid;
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
  background: rgb(5 7 15 / 55%);
  border: 1px solid rgb(255 255 255 / 10%);
}

.icon-only.on {
  color: var(--primary);
}

.icon-only.on.secondary {
  color: var(--secondary);
}

.percent {
  min-width: 4.2ch;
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
