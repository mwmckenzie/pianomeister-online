import { densestSecond } from '@/core/bench/densestSecond'
import { percentile } from '@/core/bench/stats'
import { channelHandOf } from '@/core/hands/channelHandOf'
import { DEFAULT_HAND_ASSIGNMENT } from '@/core/hands/HandAssignment'
import { budgetMs } from '@/core/quality/budgetMs'
import type { ProbeMeasure } from '@/core/quality/ProbeMeasure'
import { applyQualityLevel } from '@/core/settings/applyQualityLevel'
import type { PlayerSettings } from '@/core/settings/PlayerSettings'
import type { QualityLevel } from '@/core/settings/QualityLevel'
import { importMidi } from '@/core/song/importMidi'
import { Engine } from '@/engine/Engine'

import longDemoUrl from '../../../test-fixtures/midi/long-demo.mid?url'
import { PlaybackSession } from '../playback/PlaybackSession'

/** Frames drawn and thrown away per level before timing (programs, buffers, caches settle). */
const WARM_UP_FRAMES = 5
/** Each level is timed for about this long, or this many frames. */
const MEASURE_MS = 2000
const MAX_FRAMES = 150
/** The song time between frames: as if at 60 fps. */
const STEP_SEC = 1 / 60
/**
 * Frames drawn per GPU wait. Real frames overlap one frame's CPU work with the last one's GPU
 * work; a wait after each frame adds them up and reads slower than the device plays (at CPU 4×
 * it once picked Lite where the suite picked High). Four keeps about 37 groups for the p90.
 */
const GROUP_FRAMES = 4

export interface ProbeOptions {
  /** The levels to try, best first; the probe stops at the first that fits. */
  readonly levels: readonly QualityLevel[]
  /** The player's settings (the look the probe draws), at each level in turn. */
  readonly settings: PlayerSettings
  /** The player's canvas size in CSS pixels: the probe draws at the same size. */
  readonly width: number
  readonly height: number
  readonly signal: AbortSignal
}

/** Gives the page a turn between frames, so Home stays responsive while the probe runs. */
const yieldTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/**
 * Auto's probe (milestone 11 Phase 3b): long-demo's densest moment drawn off screen, at the
 * player's size, by an engine of its own, at each level from the best down. Frames are timed in
 * groups of four with one wait for the GPU (a one-pixel read) per group; the p90 is over the
 * groups' mean frame times. Stops at the first level whose p90 fits its budget.
 * Null when aborted (playback started); the engine and its canvas are gone either way.
 */
export async function runProbe(options: ProbeOptions): Promise<readonly ProbeMeasure[] | null> {
  const { signal } = options
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.testid = 'quality-probe-canvas'
  Object.assign(canvas.style, {
    position: 'fixed',
    left: '-100000px',
    top: '0',
    width: `${options.width}px`,
    height: `${options.height}px`,
    pointerEvents: 'none',
  })
  document.body.append(canvas)
  const engine = new Engine()
  try {
    const bytes = new Uint8Array(await (await fetch(longDemoUrl)).arrayBuffer())
    const song = await importMidi(bytes, { fileName: 'long-demo.mid' })
    if (signal.aborted) return null
    const loaded = PlaybackSession.prepare(song, { handOf: channelHandOf(DEFAULT_HAND_ASSIGNMENT) })
    const onsets = loaded.notes
      .map((n) => loaded.tempoMap.tickToSeconds(n.startTick))
      .sort((a, b) => a - b)
    const from = densestSecond(onsets, 5)
    engine.mount(canvas)
    engine.setSong({
      notes: loaded.notes,
      ppq: song.ppq,
      barMap: loaded.barMap,
      pedalIntervals: loaded.pedalIntervals,
      endTick: song.durationTicks,
      handCages: loaded.handCages,
      rolling: false,
    })
    engine.startCapture(1)
    const measured: ProbeMeasure[] = []
    for (const level of options.levels) {
      const settings = {
        ...options.settings,
        render: applyQualityLevel(options.settings.render, level),
      }
      engine.applySettings(settings)
      engine.resize()
      await engine.compiled()
      const times: number[] = []
      let frames = 0
      let spent = 0
      for (let i = 0; i < WARM_UP_FRAMES + MAX_FRAMES && spent < MEASURE_MS;) {
        if (signal.aborted) return null
        // The warm-up frames make one group of their own, then groups up to the frame cap.
        const count =
          i < WARM_UP_FRAMES
            ? WARM_UP_FRAMES
            : Math.min(GROUP_FRAMES, WARM_UP_FRAMES + MAX_FRAMES - i)
        const ticks = Array.from({ length: count }, (_, k) =>
          loaded.tempoMap.secondsToTick(from + (i + k) * STEP_SEC),
        )
        const ms = engine.timedSteps(ticks, STEP_SEC)
        if (i >= WARM_UP_FRAMES) {
          times.push(ms)
          frames += count
          spent += ms * count
        }
        i += count
        await yieldTurn()
      }
      const measure = {
        level,
        p90: Number(percentile(times, 90).toFixed(2)),
        budgetMs: Number(budgetMs(level, settings.render.frameRate).toFixed(2)),
        frames,
      }
      measured.push(measure)
      if (measure.p90 <= measure.budgetMs) break
    }
    return measured
  } finally {
    engine.dispose(true)
    canvas.remove()
  }
}
