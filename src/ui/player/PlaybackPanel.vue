<script setup lang="ts">
import { computed, provide } from 'vue'

import type { MetronomeMode } from '@/core/practice/MetronomeMode'
import type { LoopRange } from '@/core/transport/LoopRange'

import AppIcon from '../components/AppIcon.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import type { SettingOverride } from '../components/SettingOverride'
import { resetTooltipsKey } from '../components/resetTooltipsKey'
import SettingRow from '../components/SettingRow.vue'
import { usePracticeStore } from '../stores/practiceStore'
import { useYouPlayStore } from '../stores/youPlayStore'
import DockedPanel from './DockedPanel.vue'
import LoopSection from './LoopSection.vue'
import TempoSection from './TempoSection.vue'

/**
 * Playback options (milestone 11 Phase 1d): one docked panel with everything the right column's
 * toggles use. Tempo, Loop, Pre-roll (beats and sound) and Metronome (the mode its icon turns
 * on, and the volume), then "Back to ⟨loaded⟩". With a bookmark loaded the practice values are
 * temporary (brief decision 69); with Full song they edit the settings (decision 61).
 */
const props = defineProps<{
  readonly currentBpm: number
  readonly loop: LoopRange | null
  readonly draft: LoopRange
  readonly firstBar: number
  readonly lastBar: number
  /** The mode the metronome icon turns on (the last one that wasn't off). */
  readonly metronomeOnMode: Exclude<MetronomeMode, 'off'>
  /**
   * On a phone held upright (milestone 13, rule 8): the song's octaves the keyboard fits, as
   * "C2–C6", for the Keyboard section's Fit song | Full 88 switch; absent elsewhere.
   */
  readonly keyFitLabel?: string
}>()
const emit = defineEmits<{
  set: [range: LoopRange]
  clear: []
  'update:draft': [range: LoopRange]
  nudge: [edge: 'start' | 'end', bars: number]
  'update:metronomeOnMode': [mode: Exclude<MetronomeMode, 'off'>]
  revert: []
}>()
const open = defineModel<boolean>('open', { default: false })
const tempoPercent = defineModel<number>('tempoPercent', { required: true })
const full88 = defineModel<boolean>('full88', { default: false })
const KEYBOARD_CHOICES = [
  { value: 'fit', label: 'Fit song' },
  { value: 'full', label: 'Full 88' },
] as const
const practice = usePracticeStore()
/** Which hands the player plays on their MIDI keyboard (milestone 17): silent in the song. */
const youPlay = useYouPlayStore()
const YOU_PLAY = [
  { value: 'none', label: 'None' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'both', label: 'Both' },
] as const
const youPlayNote = computed(() => {
  if (youPlay.value === 'none') return 'Pick the hand you play: the song leaves it silent.'
  if (youPlay.value === 'both') return 'Both hands are silent in the song while you play them.'
  return `The ${youPlay.value} hand is silent in the song while you play it.`
})
// Only the × has a tooltip here (milestone 11 Phase 1d); reset icons keep their names.
provide(resetTooltipsKey, false)

/** With a bookmark loaded, pre-roll edits are temporary and reset to the bookmark's value. */
function practiceOverride(field: 'preRollBeats' | 'preRollMode'): SettingOverride | undefined {
  if (practice.bookmark === null) return undefined
  return {
    value: practice.current[field],
    changed: practice.isTemporary(field),
    set: (value) =>
      field === 'preRollBeats'
        ? practice.setPreRollBeats(value as number)
        : practice.setPreRollMode(value as 'muted' | 'quiet'),
    reset: () => practice.revertField(field),
  }
}
const beatsOverride = computed(() => practiceOverride('preRollBeats'))
const modeOverride = computed(() => practiceOverride('preRollMode'))

/** What the pre-roll leads into: the loop's first bar while on, else the play position. */
const preRollText = computed(() => {
  const beats = practice.current.preRollBeats
  if (beats === 0) return 'Off'
  const target = props.loop === null ? 'the play position' : `bar ${props.loop.startBar}`
  return `${beats} ${beats === 1 ? 'beat' : 'beats'} before ${target}`
})

const METRONOME_MODES = [
  { value: 'always', label: 'Always' },
  { value: 'preRoll', label: 'Pre-roll only' },
] as const
/** The icon turns the metronome on and off; here, which mode "on" is. */
function setMetronomeOnMode(mode: Exclude<MetronomeMode, 'off'>): void {
  emit('update:metronomeOnMode', mode)
  if (practice.current.metronomeMode !== 'off') practice.setMetronomeMode(mode)
}

/** What "Back to" returns to: the last loaded bookmark, or Full song. */
const backName = computed(() => practice.bookmark?.name ?? 'Full song')
</script>

<template>
  <DockedPanel v-model:open="open" label="Playback options" data-testid="playback-panel">
    <section
      v-if="youPlay.available"
      class="section"
      aria-label="You play"
      data-section="youPlay"
      data-testid="you-play-section"
    >
      <h3 class="section-caps">You play</h3>
      <div class="row">
        <span class="label">Hand</span>
        <SegmentedControl
          :model-value="youPlay.value"
          :options="YOU_PLAY"
          label="You play"
          data-testid="you-play"
          @update:model-value="youPlay.set($event)"
        />
      </div>
      <p class="note" data-testid="you-play-note">{{ youPlayNote }}</p>
    </section>
    <TempoSection v-model:tempo-percent="tempoPercent" :current-bpm="currentBpm" />
    <LoopSection
      :loop="loop"
      :draft="draft"
      :first-bar="firstBar"
      :last-bar="lastBar"
      @set="emit('set', $event)"
      @clear="emit('clear')"
      @update:draft="emit('update:draft', $event)"
      @nudge="(edge, bars) => emit('nudge', edge, bars)"
    />
    <section class="section" aria-label="Pre-roll" data-section="preRoll">
      <h3 class="section-caps">Pre-roll</h3>
      <SettingRow
        setting-key="practice.preRollBeats"
        inverted
        :value-text="preRollText"
        :end-label="loop === null ? 'play position' : `bar ${loop.startBar}`"
        :override="beatsOverride"
      />
      <SettingRow setting-key="practice.preRollMode" :override="modeOverride" />
    </section>
    <section class="section" aria-label="Metronome" data-section="metronome">
      <h3 class="section-caps">Metronome</h3>
      <div class="row">
        <span class="label">When on</span>
        <SegmentedControl
          :model-value="metronomeOnMode"
          :options="METRONOME_MODES"
          label="Metronome when on"
          data-testid="metronome-on-mode"
          @update:model-value="setMetronomeOnMode"
        />
      </div>
      <SettingRow setting-key="audio.metronomeVolume" />
    </section>
    <section
      v-if="keyFitLabel !== undefined"
      class="section"
      aria-label="Keyboard"
      data-section="keyboard"
    >
      <h3 class="section-caps">Keyboard</h3>
      <div class="row">
        <span class="label">{{
          full88 ? 'All 88 keys' : `${keyFitLabel} · the song's octaves`
        }}</span>
        <SegmentedControl
          :model-value="full88 ? 'full' : 'fit'"
          :options="KEYBOARD_CHOICES"
          label="Keyboard"
          data-testid="keyboard-fit"
          @update:model-value="full88 = $event === 'full'"
        />
      </div>
    </section>
    <!-- "Back to" and the name on its own dim line: auto names are long (up to two lines, then
         an ellipsis; the full name in the tooltip). -->
    <button
      v-if="practice.changed.length > 0"
      type="button"
      class="back"
      :title="`Back to ${backName}`"
      data-testid="back-to-loaded"
      @click="emit('revert')"
    >
      <AppIcon name="reset" :size="16" class="back-icon" />
      <span class="back-text">
        <span>Back to</span>
        <span class="back-name" data-testid="back-to-name">{{ backName }}</span>
      </span>
    </button>
  </DockedPanel>
</template>

<style scoped>
.section {
  display: grid;
  gap: var(--space-2);
  padding: 14px 0 16px;
  border-bottom: 1px solid var(--divider);
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.note {
  margin: 0;
  color: var(--text-3);
  font-size: var(--text-sm);
}

.label {
  font-size: var(--text-md);
}

.back {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  min-width: 0;
  margin-top: 4px;
  padding: 6px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-1);
  font: inherit;
  font-size: var(--text-sm);
  text-align: left;
  cursor: pointer;
}

.back:hover {
  background: var(--field);
}

.back:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring-field);
}

.back-icon {
  margin-top: 1px;
  color: var(--text-3);
}

.back-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* The name: dim, wrapping within the panel, at most two lines. */
.back-name {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-3);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow-wrap: anywhere;
}
</style>
