import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'

import type { CalibrationResult } from '@/core/input/calibrate'

import { useMidiStore } from './midiStore'
import { useSettingsStore } from './settingsStore'

/**
 * Latency calibration (milestone 17), between the MIDI tab that asks for it and shows its result,
 * and the player, whose highway it runs on.
 */
export const useCalibrationStore = defineStore('calibration', () => {
  const settings = useSettingsStore()
  const midi = useMidiStore()
  /** Counts up: the player starts one for each. */
  const requests = ref(0)
  const running = ref(false)
  /** Notes that have reached the line. */
  const landed = ref(0)
  /** The last one's, until the tab closes. */
  const result = shallowRef<CalibrationResult | null>(null)

  /** Asked for on another page: the player starts it once it's ready. */
  const waiting = ref(false)

  function request(): void {
    requests.value++
  }

  /** From a page that isn't over the player (the analysis): it opens, then calibrates. */
  function requestOnPlayer(): void {
    waiting.value = true
    requests.value++
  }

  function begin(): void {
    waiting.value = false
    running.value = true
    landed.value = 0
    result.value = null
  }

  /** `found` is null when it was cancelled. */
  function end(found: CalibrationResult | null): void {
    running.value = false
    result.value = found
    if (found?.ok !== true) return
    settings.set('midi.inputOffset', found.offsetMs)
    midi.rememberCalibration({ offsetMs: found.offsetMs, spreadMs: found.spreadMs })
  }

  return { requests, waiting, running, landed, result, request, requestOnPlayer, begin, end }
})
