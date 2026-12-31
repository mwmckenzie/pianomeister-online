<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { noteName } from '@/core/noteName'

import AppButton from '../components/AppButton.vue'
import SelectField from '../components/SelectField.vue'
import SettingRow from '../components/SettingRow.vue'
import SettingsSection from '../components/SettingsSection.vue'
import { useCalibrationStore } from '../stores/calibrationStore'
import { useMidiStore } from '../stores/midiStore'
import { useSettingsStore } from '../stores/settingsStore'
import CalibrationPanel from './CalibrationPanel.vue'
import MidiKeys from './MidiKeys.vue'

/**
 * Settings → MIDI (milestone 17): the player's keyboard, what it sends, and how it's read. Opening
 * the tab is what asks the browser for MIDI access.
 */
const NONE = 'none'
/** This long without a message from a connected device, the panel says so. */
const SILENCE_MS = 5000

const midi = useMidiStore()
const settings = useSettingsStore()
const calibration = useCalibrationStore()
onMounted(() => void midi.start())

const options = computed(() => {
  const { picked, devices } = midi
  const unplugged = picked !== null && !devices.some((d) => d.key === picked.key)
  return [
    { value: NONE, label: 'None' },
    ...devices.map((d) => ({ value: d.key, label: d.name })),
    ...(unplugged ? [{ value: picked.key, label: `${picked.name} (not connected)` }] : []),
  ]
})

const statusLine = computed(() => {
  if (midi.status === 'asking') return 'Waiting for the browser to allow MIDI…'
  if (midi.status === 'refused') {
    return "The browser didn't allow MIDI. Allow MIDI devices for this site in its settings, then try again."
  }
  if (midi.connected) return "Connected. It opens by itself whenever it's plugged in."
  if (midi.picked !== null) return "Not connected. It opens by itself when it's plugged in."
  return midi.devices.length === 0
    ? 'No MIDI keyboard found. Plug one in and turn it on.'
    : 'Pick your keyboard.'
})

const silent = ref(false)
let timer = 0
watch(
  () => [midi.connected, midi.messages === 0] as const,
  ([connected, nothing]) => {
    window.clearTimeout(timer)
    silent.value = false
    if (connected && nothing) timer = window.setTimeout(() => (silent.value = true), SILENCE_MS)
  },
  { immediate: true },
)
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <p v-if="!midi.supported" class="text" data-testid="midi-unsupported">
    This browser can't use MIDI keyboards. MIDI input needs Chrome, Edge or Firefox.
  </p>
  <template v-else>
    <section class="block" aria-label="Keyboard">
      <h3 class="section-caps">Keyboard</h3>
      <div class="row">
        <label for="midi-device">Device</label>
        <SelectField
          id="midi-device"
          :model-value="midi.picked?.key ?? NONE"
          :options="options"
          :disabled="midi.status !== 'ready'"
          label="Device"
          data-testid="midi-device"
          @update:model-value="midi.pick($event === NONE ? null : $event)"
        />
      </div>
      <div class="row">
        <p class="hint" role="status" data-testid="midi-status">
          <span v-if="midi.connected" class="dot" aria-hidden="true" />{{ statusLine }}
        </p>
        <AppButton v-if="midi.status === 'refused'" data-testid="midi-retry" @click="midi.start()">
          Try again
        </AppButton>
      </div>
      <div v-if="midi.asksAboutSound" class="panel question" data-testid="midi-sound-question">
        <span>Does your {{ midi.picked?.name }} make its own sound?</span>
        <span class="answers">
          <AppButton variant="primary" data-testid="midi-sound-yes" @click="midi.answerSound(true)">
            Yes
          </AppButton>
          <AppButton data-testid="midi-sound-no" @click="midi.answerSound(false)">
            No, use the app's piano
          </AppButton>
        </span>
      </div>
      <div v-if="midi.connected" class="panel" data-testid="midi-test-panel">
        <MidiKeys :held="midi.held" />
        <div class="log">
          <p v-if="silent" data-testid="midi-silent">
            Nothing received from {{ midi.picked?.name }}. Press a key; if nothing lights, check its
            cable and USB or MIDI settings.
          </p>
          <p v-else-if="midi.heard.length === 0">Press a key to test it.</p>
          <span v-for="note in midi.heard" :key="note.id" data-testid="midi-heard">
            <b>{{ noteName(note.midi) }}</b> velocity {{ note.velocity }} · ch {{ note.channel
            }}<template v-if="note.ignored"> · ignored</template>
          </span>
          <span v-if="midi.pedalDown" class="pedal" data-testid="midi-pedal">Pedal down</span>
        </div>
      </div>
    </section>
    <SettingsSection v-if="midi.picked !== null" section-id="midiPlay" title="Playing along">
      <SettingRow setting-key="midi.practising" />
      <p class="hint">What your practice is measured for. It changes nothing you hear.</p>
      <SettingRow setting-key="midi.silencePlayed" />
      <p class="hint">The song leaves those hands silent while your keyboard is connected.</p>
      <SettingRow setting-key="midi.record" />
      <div v-if="settings.settings.midi.record && !midi.calibratedNow" class="row">
        <p class="hint calibrate" data-testid="midi-needs-calibration">
          Calibrate to start recording: your timing can't be judged before that.
        </p>
        <AppButton
          :disabled="!midi.connected"
          data-testid="midi-calibrate-first"
          @click="calibration.request()"
        >
          Calibrate…
        </AppButton>
      </div>
      <p v-else class="hint">
        Everything you play along is kept. A time through is measured if you play enough of its
        notes.
      </p>
      <SettingRow setting-key="midi.keepFrom" />
      <p class="hint">
        Of the written notes for the hands you practise. It only decides what the analysis measures:
        changed, the analysis is worked out again.
      </p>
    </SettingsSection>
    <details v-if="midi.picked !== null" class="advanced" data-testid="midi-advanced">
      <summary><span class="section-caps">Advanced: how your playing is measured</span></summary>
      <SettingsSection
        section-id="midiMeasures"
        title="Advanced"
        :show-title="false"
        reset-label="Reset advanced"
      >
        <SettingRow setting-key="midi.matchWindow" />
        <p class="hint">
          How far from a note you can press and still play it, as a share of the beat; never under
          100 ms. For what is kept from now on, the analysis and the two key effects.
        </p>
        <SettingRow setting-key="midi.releaseBeat" />
        <p class="hint">
          Of a beat, before or after the note's written end. It changes what is shown, not what is
          kept, like the next two.
        </p>
        <SettingRow setting-key="midi.releaseShare" />
        <p class="hint">Of the note's own length, where that is less.</p>
        <SettingRow setting-key="midi.releaseMin" />
        <p class="hint">So very short notes aren't judged too closely.</p>
        <SettingRow setting-key="midi.holdLimit" />
        <p class="hint">
          Of attack spread: the analysis shows the fastest tempo your middle loop stays within it.
        </p>
      </SettingsSection>
    </details>
    <SettingsSection section-id="midiSound" title="Sound">
      <SettingRow setting-key="midi.echo" />
      <p class="hint" data-testid="midi-echo-hint">
        For a keyboard without sound of its own. Your pedal works on these notes too.
      </p>
    </SettingsSection>
    <SettingsSection v-if="midi.picked !== null" section-id="midiTiming" title="Timing">
      <SettingRow setting-key="midi.inputOffset" />
      <CalibrationPanel />
    </SettingsSection>
    <SettingsSection section-id="midiNotes" title="Keys and notes">
      <SettingRow setting-key="midi.octaveShift" />
      <SettingRow setting-key="midi.minVelocity" />
      <SettingRow setting-key="midi.channel" />
    </SettingsSection>
    <SettingsSection
      v-if="midi.picked !== null"
      section-id="midiKeyboard"
      title="On the keyboard"
      reset-label="Reset keyboard effects"
    >
      <SettingRow setting-key="midi.keyEffects" />
      <p class="hint">Whose notes set off the look's sparks, flames, glow and light on the keys.</p>
      <SettingRow setting-key="midi.rightNotes" />
      <p class="hint">The border brightens for a moment when you play a note of the song.</p>
      <SettingRow setting-key="midi.wrongKeys" />
      <p class="hint">
        A key you press that the song doesn't play there turns grey while you hold it.
      </p>
      <p class="hint both">Both go by the hands you're practising.</p>
    </SettingsSection>
  </template>
</template>

<style scoped>
.block {
  padding-bottom: var(--space-6);
}

.row,
.question {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-3);
}

.row {
  min-height: 44px;
  font-size: var(--text-md);
}

.text {
  color: var(--text-2);
  line-height: 1.5;
}

.hint {
  flex: 1;
  margin: 0;
  color: var(--text-3);
  font-size: var(--text-sm);
}

.advanced {
  padding-bottom: var(--space-4);
}

.advanced summary {
  min-height: max(32px, var(--target-min));
  padding: var(--space-2) 0;
  cursor: pointer;
}

.advanced summary .section-caps {
  margin-left: 6px;
}

.advanced summary:focus-visible {
  outline: 2px solid var(--text-strong);
  outline-offset: 2px;
}

.hint.calibrate {
  color: var(--text-1);
}

.hint.both {
  margin-top: var(--space-3);
}

.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 8px;
  border-radius: 50%;
  background: var(--secondary);
}

.panel {
  margin-top: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--field);
}

.answers {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.log {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  /* One line kept, so the panel doesn't move as notes come and go. */
  min-height: 1.5em;
  margin-top: 10px;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.log p {
  margin: 0;
}

.log b {
  color: var(--text-1);
}

.pedal {
  margin-left: auto;
  color: var(--text-1);
}
</style>
