import { defineStore } from 'pinia'
import { computed } from 'vue'

import { playingAlongLine } from '@/core/play/playingAlongLine'
import type { PractisedHands } from '@/core/play/PractisedHands'
import type { SilentHands } from '@/core/play/SilentHands'

import { useMidiStore } from './midiStore'
import { useSettingsStore } from './settingsStore'

/**
 * Playing along as it applies now (milestone 18): the two settings, while the MIDI keyboard is
 * connected. Without it nothing is practised with a keyboard, and no hand is silent with nobody
 * playing it; unplugged mid-song, the hand comes back.
 */
export const usePlayingAlongStore = defineStore('playingAlong', () => {
  const midi = useMidiStore()
  const settings = useSettingsStore()
  const own = computed(() => settings.settings.midi)

  /** Null without the keyboard. */
  const practising = computed<PractisedHands | null>(() =>
    midi.connected ? own.value.practising : null,
  )
  const silent = computed<SilentHands>(() =>
    practising.value !== null && own.value.silencePlayed ? practising.value : 'none',
  )
  const recording = computed(() => midi.connected && own.value.record && midi.calibratedNow)
  const line = computed(() =>
    practising.value === null
      ? null
      : playingAlongLine({
          practising: practising.value,
          silenced: silent.value !== 'none',
          needsCalibration: own.value.record && !midi.calibratedNow,
        }),
  )
  return { practising, silent, recording, line }
})
