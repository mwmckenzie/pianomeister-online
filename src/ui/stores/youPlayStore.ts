import { defineStore } from 'pinia'
import { computed } from 'vue'

import type { YouPlay } from '@/core/play/YouPlay'

import { useMidiStore } from './midiStore'
import { useSettingsStore } from './settingsStore'

/**
 * You play as it applies now (milestone 17): the setting, while the MIDI keyboard is connected.
 * Without it the hand would be silent with nobody playing it, so it counts as None; unplugged
 * mid-song, the hand comes back.
 */
export const useYouPlayStore = defineStore('youPlay', () => {
  const midi = useMidiStore()
  const settings = useSettingsStore()
  const value = computed<YouPlay>(() => (midi.connected ? settings.settings.midi.youPlay : 'none'))
  return { value }
})
