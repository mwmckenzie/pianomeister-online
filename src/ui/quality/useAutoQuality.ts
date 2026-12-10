import { onBeforeUnmount, watch } from 'vue'

import type { GovernorChange, GovernorEvent } from '@/core/quality/governor'
import { probeVerdict } from '@/core/quality/probeVerdict'
import type { Engine } from '@/engine/Engine'

import type { PlaybackSession } from '../playback/PlaybackSession'
import { useQualityStore } from '../stores/qualityStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useToastStore } from '../stores/toastStore'
import { useUiStateStore } from '../stores/uiStateStore'
import { runProbe } from './runProbe'

/** The probe waits for this long stopped and idle (Home or the player at rest). */
const IDLE_MS = 1000
/** The note (design rule 1: in the top band, once per session). */
const REDUCED_NOTE = 'Effects reduced for smooth playback'

interface AutoQualityDeps {
  readonly engine: () => Engine | null
  readonly session: () => PlaybackSession | null
  readonly canvas: () => HTMLCanvasElement | null
  /** The benchmark runs: no probe of its own, no note. */
  readonly benching: () => boolean
}

/**
 * Auto in the player (milestone 11 Phase 3b): what the engine draws, the governor fed from the
 * engine's frames and the transport's safe points, the note after a step down, and the probe at
 * the first stopped, idle second (Home showing or not) when this device has no result yet, or
 * when "Run the check again" asks.
 */
export function useAutoQuality(deps: AutoQualityDeps) {
  const quality = useQualityStore()
  const settingsStore = useSettingsStore()
  const toasts = useToastStore()
  const ui = useUiStateStore()
  const unsubscribe: (() => void)[] = []
  let idleTimer = 0
  let probe: AbortController | null = null
  let requested = false

  const playing = () => deps.session()?.transport.state === 'playing'

  /** The settings the engine draws: under Auto at the level Auto is at now. */
  function engineSettings() {
    return quality.engineSettings(settingsStore.snapshot())
  }

  function apply(): void {
    deps.engine()?.applySettings(engineSettings())
  }

  function changed(change: GovernorChange | null): void {
    if (change === null || change.reason !== 'stutter' || deps.benching() || quality.noted) return
    quality.noted = true
    toasts.showActions(REDUCED_NOTE, [
      {
        label: 'Device settings',
        run: () => {
          ui.sidebarTab = 'device'
          ui.sidebarSection = 'render'
          ui.sidebarOpen = true
        },
      },
    ])
  }

  const event = (e: GovernorEvent) => changed(quality.feed(e))

  /** The probe at the next stopped, idle second, if there's something to probe. */
  function schedule(): void {
    window.clearTimeout(idleTimer)
    if (!(quality.needsProbe || requested) || quality.checking || playing()) return
    idleTimer = window.setTimeout(() => void run(), IDLE_MS)
  }

  async function run(): Promise<void> {
    const canvas = deps.canvas()
    const levels = quality.start.levels
    if (canvas === null || playing() || deps.benching() || quality.checking) return
    if (levels.length === 0) {
      requested = false
      return
    }
    quality.checking = true
    probe = new AbortController()
    // A result that arrives while this one runs (another check, a test seam) stands.
    const before = quality.record
    try {
      const measured = await runProbe({
        levels,
        settings: settingsStore.snapshot(),
        width: Math.max(1, canvas.clientWidth),
        height: Math.max(1, canvas.clientHeight),
        signal: probe.signal,
      })
      if (measured === null) return
      requested = false
      if (quality.record !== before) return
      quality.saveRecord({
        version: 1,
        gpu: quality.gpu ?? '',
        level: probeVerdict(measured),
        at: new Date().toISOString(),
        rule: quality.start.rule,
        measured,
      })
    } finally {
      quality.checking = false
      probe = null
      // Aborted (playback started): again at the next idle second.
      schedule()
    }
  }

  /** Once the engine has drawn: its GPU, and its frames for the governor. */
  function attachEngine(engine: Engine): void {
    quality.setGpu(engine.gpuInfo()?.renderer ?? null)
    engine.onInterval = (interval, isPlaying) =>
      quality.feed({ kind: 'frame', interval, playing: isPlaying })
    schedule()
  }

  function attachSession(session: PlaybackSession): void {
    unsubscribe.push(
      session.bus.on('timelineChange', ({ reason }) => {
        if (reason === 'play') {
          window.clearTimeout(idleTimer)
          probe?.abort()
        }
        if (reason === 'pause') event({ kind: 'pause' })
        if (reason === 'stop' || reason === 'end') event({ kind: 'stop' })
        if (reason === 'song') event({ kind: 'song' })
        if (reason === 'pause' || reason === 'stop' || reason === 'end') schedule()
      }),
      session.bus.on('loopWrap', () => event({ kind: 'loop' })),
    )
  }

  /** A playlist's crossfade seam (listening mode): a safe point. */
  function seam(): void {
    event({ kind: 'seam' })
  }

  /**
   * Test seam (`?stats=1`): a new play that stutters for long enough, then pauses, so the
   * governor steps down once, as it would (and the note shows, once per session).
   */
  function nudgeDown(): void {
    event({ kind: 'stop' })
    for (let ms = 0; ms < 8000; ms += 100) {
      quality.feed({ kind: 'frame', interval: 100, playing: true })
    }
    event({ kind: 'pause' })
  }

  watch(() => quality.current, apply)
  watch(() => quality.needsProbe, schedule)
  watch(
    () => quality.probeRequests,
    () => {
      requested = true
      schedule()
    },
  )

  onBeforeUnmount(() => {
    window.clearTimeout(idleTimer)
    probe?.abort()
    for (const off of unsubscribe) off()
    const engine = deps.engine()
    if (engine !== null) engine.onInterval = null
  })

  return { engineSettings, attachEngine, attachSession, seam, nudgeDown }
}
