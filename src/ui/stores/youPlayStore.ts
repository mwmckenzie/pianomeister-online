import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import type { YouPlay } from '@/core/play/YouPlay'

import { useMidiStore } from './midiStore'

/**
 * You play (milestone 17): which hands the player plays themselves. For this visit only: not a
 * setting, and no bookmark has it. It needs a picked MIDI keyboard; without one there is nothing to
 * record, so it isn't shown and counts as None.
 */
export const useYouPlayStore = defineStore('youPlay', () => {
  const midi = useMidiStore()
  const chosen = ref<YouPlay>('none')
  /** What the toggle turns on. */
  const last = ref<Exclude<YouPlay, 'none'>>('right')

  const available = computed(() => midi.supported && midi.picked !== null)
  const value = computed<YouPlay>(() => (available.value ? chosen.value : 'none'))

  function set(next: YouPlay): void {
    chosen.value = next
    if (next !== 'none') last.value = next
  }

  function toggle(): void {
    set(chosen.value === 'none' ? last.value : 'none')
  }

  return { available, value, last, set, toggle }
})
