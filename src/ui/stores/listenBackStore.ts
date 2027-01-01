import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'

import type { AnalysisPlace } from '../analysis/AnalysisPlace'

/** What is listened back to, as the player names it. */
export interface ListenedTo {
  /** Epoch ms. */
  readonly at: number
  readonly tempoPercent: number
}

/**
 * Listening back to a time through (milestone 20): whether the player does, and what the analysis
 * page needs to be as it was after Back. In memory only.
 */
export const useListenBackStore = defineStore('listenBack', () => {
  const current = shallowRef<ListenedTo | null>(null)
  /** The address a ▶ was pressed for: that one plays at once. Coming to it otherwise doesn't. */
  const asked = ref<string | null>(null)
  const place = shallowRef<AnalysisPlace | null>(null)

  /** Just before the player opens at `place.to`. */
  function ask(from: AnalysisPlace): void {
    place.value = from
    asked.value = from.to
  }

  /** Whether a ▶ asked for this address; only once. */
  function takeAsked(address: string): boolean {
    const isAsked = asked.value === address
    asked.value = null
    return isAsked
  }

  /**
   * How the analysis page at `address` was, if it is come back to: the browser's history then has
   * what it was left for right after it (`next`).
   */
  function placeFor(address: string, next: unknown): AnalysisPlace | null {
    const left = place.value
    return left !== null && left.from === address && left.to === next ? left : null
  }

  return { current, ask, takeAsked, placeFor }
})
