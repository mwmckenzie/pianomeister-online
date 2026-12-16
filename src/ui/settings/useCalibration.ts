import { onBeforeUnmount, ref } from 'vue'

import { CALIBRATION } from '@/core/input/CALIBRATION'
import { calibrate, type CalibrationResult } from '@/core/input/calibrate'

import { sharedSession } from '../playback/sharedSession'
import { useMidiStore } from '../stores/midiStore'
import { useSettingsStore } from '../stores/settingsStore'

const BEAT_SEC = 60 / CALIBRATION.bpm
/** From the button to the first click: time to get back to the keys. */
const LEAD_SEC = 1.5

/**
 * Latency calibration (milestone 17): metronome clicks, and the player's taps along with them. The
 * taps go through the same mapping as their notes do later (heardAt), so whatever it leaves over
 * ends up in the offset.
 */
export function useCalibration() {
  const settings = useSettingsStore()
  const midi = useMidiStore()
  /** Clicks heard so far, while running; null otherwise. */
  const click = ref<number | null>(null)
  const result = ref<CalibrationResult | null>(null)
  let stop: (() => void) | null = null

  async function start(): Promise<void> {
    stop?.()
    result.value = null
    click.value = 0
    const session = sharedSession()
    session.transport.pause()
    let cancelled = false
    stop = () => (cancelled = true)
    await session.unlock()
    if (cancelled) return
    const { context, output } = session
    const first = context.currentTime + LEAD_SEC
    const clicks = Array.from({ length: CALIBRATION.clicks }, (_, i) => first + i * BEAT_SEC)
    const taps: number[] = []
    const off = session.bus.on('inputNoteOn', ({ atMs }) => taps.push(session.heardAt(atMs)))
    for (const time of clicks) output.playClick(time, false)
    // The dots light when the clicks are heard.
    const until = (time: number) => Math.max(0, (time - session.heardAt(performance.now())) * 1000)
    const timers = clicks.map((time, i) => setTimeout(() => (click.value = i + 1), until(time)))
    const end = (clicks[clicks.length - 1] ?? first) + BEAT_SEC / 2 + 0.1
    timers.push(
      setTimeout(() => {
        stop?.()
        finish(calibrate(clicks, taps))
      }, until(end)),
    )
    stop = () => {
      off()
      for (const timer of timers) clearTimeout(timer)
      output.cancelPending(context.currentTime)
      click.value = null
      stop = null
    }
  }

  function finish(found: CalibrationResult): void {
    result.value = found
    if (!found.ok) return
    settings.set('midi.inputOffset', found.offsetMs)
    midi.rememberCalibration({ offsetMs: found.offsetMs, spreadMs: found.spreadMs })
  }

  function cancel(): void {
    stop?.()
    click.value = null
  }

  onBeforeUnmount(cancel)
  return { click, result, start, cancel }
}
