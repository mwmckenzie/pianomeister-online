import { calibrate, type CalibrationResult } from '@/core/input/calibrate'
import { CALIBRATION } from '@/core/input/CALIBRATION'
import {
  CALIBRATION_BEAT_SEC,
  CALIBRATION_LEAD_SEC,
  calibrationTick,
} from '@/core/input/calibrationSong'

import type { PlaybackSession } from '../playback/PlaybackSession'

/** From the start to the notes moving: the settings have closed by then. */
const SETTLE_SEC = 0.4
/** After the last note: half a beat for its press, and a moment for the message to arrive. */
const TAIL_SEC = CALIBRATION_BEAT_SEC / 2 + 0.1

/**
 * One calibration (milestone 17): the notes' clicks on the audio clock, and the player's presses
 * along with them. The presses go through the same mapping as their notes do later (heardAt), and
 * the highway is drawn on the same clock as a song's, so whatever either leaves over ends up in
 * the offset. The transport stays paused: nothing here is practice.
 */
export class CalibrationRun {
  private readonly first: number
  private readonly timers: ReturnType<typeof setTimeout>[]
  private readonly off: () => void

  /** The audio context must be running. */
  constructor(
    private readonly session: PlaybackSession,
    on: {
      /** This many notes have reached the line. */
      readonly landed: (count: number) => void
      readonly done: (result: CalibrationResult) => void
    },
  ) {
    const { context, output, bus } = session
    const first = context.currentTime + SETTLE_SEC + CALIBRATION_LEAD_SEC
    this.first = first
    const count = CALIBRATION.practice + CALIBRATION.counted
    const notes = Array.from({ length: count }, (_, i) => first + i * CALIBRATION_BEAT_SEC)
    const presses: number[] = []
    this.off = bus.on('inputNoteOn', ({ atMs }) => presses.push(session.heardAt(atMs)))
    for (const time of notes) output.playClick(time, false)
    const heardNow = session.heardAt(performance.now())
    const until = (time: number) => Math.max(0, (time - heardNow) * 1000)
    this.timers = notes.map((time, i) => setTimeout(() => on.landed(i + 1), until(time)))
    const end = (notes[count - 1] ?? first) + TAIL_SEC
    this.timers.push(
      setTimeout(() => {
        this.stop()
        on.done(calibrate(notes, presses))
      }, until(end)),
    )
  }

  /** The highway's tick at visual time `visual`. */
  tickAt(visual: number): number {
    return calibrationTick(visual - this.first)
  }

  stop(): void {
    this.off()
    for (const timer of this.timers) clearTimeout(timer)
    this.session.output.cancelPending(this.session.context.currentTime)
  }
}
