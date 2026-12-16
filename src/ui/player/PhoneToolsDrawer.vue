<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue'
import DrawerRow from './DrawerRow.vue'
import PhoneDrawer from './PhoneDrawer.vue'
import type { ToolsState } from './ToolsState'

/**
 * The phone's practice tools (milestone 13, decision 3; board phone-land-tools): the desktop
 * right column as a drawer from the right edge, each row with its state. Tempo has − and +, a
 * step of the Settings tempo step each. It keeps playing; the toggles keep it open, while
 * Playback options closes it, since that panel opens over the player.
 */
defineProps<{ readonly state: ToolsState }>()
const emit = defineEmits<{
  overview: []
  loop: []
  youPlay: []
  tempoStep: [direction: -1 | 1]
  preRoll: []
  metronome: []
  save: []
  playbackOptions: []
}>()
const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <PhoneDrawer
    v-model:open="open"
    side="right"
    title="Practice tools · keeps playing"
    icon="sliders"
    close-label="Close practice tools"
    data-testid="tools-drawer"
  >
    <DrawerRow
      icon="overview"
      label="Overview"
      :on="state.overviewOpen"
      :aria-pressed="state.overviewOpen"
      data-testid="tools-overview"
      @click="emit('overview')"
    />
    <DrawerRow
      icon="loop"
      label="Loop"
      tone="secondary"
      :value="state.loopValue"
      :on="state.loopOn"
      :aria-pressed="state.loopOn"
      data-testid="tools-loop"
      @click="emit('loop')"
    />
    <DrawerRow
      v-if="state.youPlayValue !== null"
      icon="hand"
      label="You play"
      tone="secondary"
      :value="state.youPlayValue"
      :on="state.youPlayOn"
      :aria-pressed="state.youPlayOn"
      data-testid="tools-you-play"
      @click="emit('youPlay')"
    />
    <div class="tempo-row" role="group" aria-label="Tempo" data-testid="tools-tempo">
      <AppIcon name="tempo" :size="22" class="icon" />
      <span class="label">Tempo</span>
      <button
        type="button"
        class="step"
        aria-label="Tempo down"
        data-testid="tools-tempo-down"
        @click="emit('tempoStep', -1)"
      >
        −
      </button>
      <span
        class="percent"
        :class="{ on: state.tempoPercent !== 100 }"
        data-testid="tools-tempo-value"
        >{{ state.tempoPercent }} %</span
      >
      <button
        type="button"
        class="step"
        aria-label="Tempo up"
        data-testid="tools-tempo-up"
        @click="emit('tempoStep', 1)"
      >
        +
      </button>
    </div>
    <DrawerRow
      icon="countIn"
      label="Pre-roll"
      :value="state.preRollValue"
      :on="state.preRollOn"
      :aria-pressed="state.preRollOn"
      data-testid="tools-pre-roll"
      @click="emit('preRoll')"
    />
    <DrawerRow
      icon="metronome"
      label="Metronome"
      :value="state.metronomeValue"
      :on="state.metronomeOn"
      :aria-pressed="state.metronomeOn"
      data-testid="tools-metronome"
      @click="emit('metronome')"
    />
    <DrawerRow
      icon="bookmarkAdd"
      label="Save as bookmark"
      :disabled="!state.canSave"
      data-testid="tools-save"
      @click="emit('save')"
    />
    <DrawerRow
      icon="playbackOptions"
      label="Playback options"
      :on="state.playbackOpen"
      data-testid="tools-playback"
      @click="emit('playbackOptions')"
    />
  </PhoneDrawer>
</template>

<style scoped>
.tempo-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: max(40px, var(--target-min));
  padding: 0 0 0 14px;
}

.icon {
  flex-shrink: 0;
  margin-right: 6px;
  color: var(--text-2);
}

.label {
  flex: 1;
  color: var(--text-1);
  font-size: var(--text-base);
}

.step {
  display: grid;
  width: max(36px, var(--target-min));
  height: max(36px, var(--target-min));
  place-items: center;
  padding: 0;
  border: 1px solid var(--divider-strong, rgb(255 255 255 / 14%));
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-1);
  font: inherit;
  font-size: var(--text-lg);
  cursor: pointer;
}

.step:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.percent {
  min-width: 4.2ch;
  color: var(--text-2);
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.percent.on {
  color: var(--primary);
}
</style>
