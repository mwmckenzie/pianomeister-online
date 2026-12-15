import type { BenchCell, BenchSuite } from '@/core/bench/BenchCell'
import {
  BENCH_SCHEMA,
  BENCH_VERSION,
  type BenchRun,
  type CellResult,
} from '@/core/bench/BenchResult'
import { cellKey } from '@/core/bench/cellKey'
import { densestSecond } from '@/core/bench/densestSecond'
import { BLOCK_EVERY_MS, blockMs, CLOCK_PROBES, INAUDIBLE_LEVEL } from '@/core/bench/CLOCK_PROBES'
import { reloadsSecondPass, SECOND_PASS_PROBES } from '@/core/bench/SECOND_PASS_PROBE'
import { measuredSec, SEGMENT_SEC, WARM_UP_SEC } from '@/core/bench/SEGMENTS'
import { channelHandOf } from '@/core/hands/channelHandOf'
import { DEFAULT_HAND_ASSIGNMENT } from '@/core/hands/HandAssignment'
import { BUILT_IN_LOOKS } from '@/core/looks/BUILT_IN_LOOKS'
import { lookSettings } from '@/core/looks/lookValues'
import type { Playlist } from '@/core/playlists/Playlist'
import type { AudioSettings } from '@/audio/AudioSettings'
import { applyQualityLevel } from '@/core/settings/applyQualityLevel'
import { budgetMs } from '@/core/quality/budgetMs'
import { frameCapMs } from '@/core/settings/frameCapMs'
import { DEFAULT_SETTINGS } from '@/core/settings/DEFAULT_SETTINGS'
import type { PlayerSettings } from '@/core/settings/PlayerSettings'
import { restoreValues } from '@/core/settings/settingGroups'
import type { SettingKey } from '@/core/settings/SettingKey'
import { importMidi } from '@/core/song/importMidi'
import type { Song } from '@/core/song/Song'

import type { PlaybackSession } from '../playback/PlaybackSession'
import longDemoUrl from '../../../test-fixtures/midi/long-demo.mid?url'
import type { BenchHost } from './BenchHost'
import { CellRecorder } from './CellRecorder'
import { measureRefresh, readDevice } from './readDevice'

/** A cell disturbed (tab hidden, window resized) is measured again, so often. */
const TRIES = 3
/** Seconds of the crossfade cell before the second song starts sounding. */
const BEFORE_SEAM_SEC = 3
/** Seconds of the seam-ahead cell before the seam: its measure ends 1 s short of it. */
const AHEAD_OF_SEAM_SEC = 14
/** A cell with fewer frames isn't worth percentiles. */
const FEW_FRAMES = 30
/** The most a cell goes on for that many. */
const EXTRA_SEC = 15
/** Software WebGL takes seconds a frame: a cell there is this many frames, whatever they take… */
const SOFTWARE_FRAMES = 10
/** …and gives up here (a window the browser has stopped drawing). */
const SOFTWARE_LIMIT_SEC = 120
/** The samples suite's probe cells measure this long at most while the second pass loads. */
const SECOND_PASS_LIMIT_SEC = 90
/** Then, outside the measurement, this long at most for it to finish before the next cell. */
const SECOND_PASS_SETTLE_SEC = 180

export interface BenchOptions {
  readonly suite: BenchSuite
  readonly cells: readonly BenchCell[]
  readonly label: string
  readonly notes: string
  readonly signal: AbortSignal
  /** Puts a cell's settings on screen (never stored). */
  readonly setSettings: (settings: PlayerSettings) => void
  readonly onProgress: (done: number, cell: BenchCell) => void
}

/** What a cell puts on screen: the look and level over the defaults, with the fixed camera. */
export function cellSettings(cell: BenchCell): PlayerSettings {
  const look = BUILT_IN_LOOKS.find((l) => l.id === cell.look)
  const base = look === undefined ? DEFAULT_SETTINGS : lookSettings(DEFAULT_SETTINGS, look)
  const settings: PlayerSettings = {
    ...base,
    camera: DEFAULT_SETTINGS.camera,
    render: applyQualityLevel(base.render, cell.quality),
    appearance: { ...base.appearance, hideControls: false },
    ...(cell.segment === 'loop' ? { highway: { ...base.highway, lookAheadBeats: 32 } } : {}),
  }
  return restoreValues(settings, new Map(Object.entries(cell.overrides) as [SettingKey, unknown][]))
}

class Cancelled extends Error {}

function wait(seconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer)
      reject(new Cancelled())
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, seconds * 1000)
    if (signal.aborted) stop()
    else signal.addEventListener('abort', stop, { once: true })
  })
}

/** Measures every cell on the real player; null when cancelled. Always puts the player back. */
export async function runBench(host: BenchHost, options: BenchOptions): Promise<BenchRun | null> {
  const { signal } = options
  const engine = host.engine()
  const session = host.session()
  if (engine === null || session === null) return null
  const flags = new Set<string>()
  const cells: CellResult[] = []
  let recorder: CellRecorder | null = null
  try {
    host.begin()
    // Auto (milestone 11 Phase 3b): the probe first, as the app runs it, with the player at
    // rest (its frames would queue on the GPU ahead of the probe's).
    const autoProbe = options.suite === 'auto' ? await host.probe() : undefined
    // Cells measure a frame's cost, paused ones too; what resting saves: bench-render --idle.
    engine.setAlwaysDraw(true)
    await session.unlock()
    const songs = await loadSongs(host)
    engine.setFrozen(true)
    const refreshMs = await measureRefresh()
    engine.setFrozen(false)
    if (refreshMs > 30) flags.add('frames capped at 30 per second or fewer')
    const device = readDevice(engine, refreshMs)
    const software = device.gpuClass === 'software'
    if (import.meta.env.DEV) flags.add('development build')
    if (autoProbe === null) flags.add('probe aborted')
    for (const [i, cell] of options.cells.entries()) {
      options.onProgress(i, cell)
      let result: CellResult | null = null
      for (let attempt = 0; attempt < TRIES && result === null; attempt++) {
        await visible(signal)
        // A capped level (Lite, Minimal: 30 fps) is judged against its own interval.
        const render = cellSettings(cell).render
        const level = cell.quality === 'auto' ? host.quality().current : cell.quality
        const capMs = frameCapMs({ ...render, quality: level }) ?? 0
        recorder = new CellRecorder(
          host,
          cell.segment,
          Math.max(refreshMs, capMs),
          options.suite === 'clock',
        )
        result = await measure(host, options, cell, songs, recorder, software)
        recorder.detach()
        if (result === null) flags.add('disturbed')
      }
      if (result === null) continue
      if (result.frames.frames < FEW_FRAMES && cell.probe !== CLOCK_PROBES.noFrames) {
        flags.add('few frames')
      }
      cells.push(result)
    }
    if ((await measureAfter(engine)) / refreshMs > 1.3) flags.add('refresh rate changed')
    return {
      schema: BENCH_SCHEMA,
      version: BENCH_VERSION,
      id: crypto.randomUUID?.() ?? String(Date.now()),
      at: new Date().toISOString(),
      suite: options.suite,
      label: options.label,
      notes: options.notes,
      app: { version: __APP_VERSION__, commit: __APP_COMMIT__, dev: import.meta.env.DEV },
      device,
      startUp: startUp(session),
      flags: [
        ...flags,
        // Milestone 14's sample timings mean the network only without these (milestone 16).
        ...(session.output.sources.cache > 0 ? ['samples from the offline cache'] : []),
      ],
      cells,
      ...(autoProbe ? { auto: autoProbe } : {}),
    }
  } catch (e) {
    if (e instanceof Cancelled) return null
    throw e
  } finally {
    recorder?.detach()
    engine.setAlwaysDraw(false)
    await host.end()
  }
}

async function measureAfter(engine: { setFrozen(on: boolean): void }): Promise<number> {
  engine.setFrozen(true)
  const refresh = await measureRefresh()
  engine.setFrozen(false)
  return refresh
}

/** Invention No. 8's hands by channel: its staves are on channels 1 and 2. */
const INVENTION_HANDS = { right: [1], left: [2] }

interface BenchSongs {
  readonly long: Song
  readonly canon: Song
  readonly invention: Song
  readonly canonId: string
  readonly inventionId: string
}

async function loadSongs(host: BenchHost): Promise<BenchSongs> {
  const response = await fetch(longDemoUrl)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const long = await importMidi(bytes, { fileName: 'long-demo.mid' })
  const entries = await host.entries()
  const bundled = async (fileName: string) => {
    const entry = entries.find((e) => e.source === 'bundled' && e.fileName === fileName)
    if (entry === undefined) throw new Error(`${fileName} isn't in the library`)
    return { id: entry.songId, song: (await host.openSong(entry.songId)).song }
  }
  const canon = await bundled('canon-in-d.mid')
  // The light segment and the crossfade's second song (milestone 12: No. 8 replaces No. 1).
  const invention = await bundled('bach-invention-8.mid')
  return {
    long,
    canon: canon.song,
    invention: invention.song,
    canonId: canon.id,
    inventionId: invention.id,
  }
}

/** One cell's numbers; null when it was disturbed and doesn't count. */
async function measure(
  host: BenchHost,
  options: BenchOptions,
  cell: BenchCell,
  songs: BenchSongs,
  recorder: CellRecorder,
  software: boolean,
): Promise<CellResult | null> {
  const { signal } = options
  const session = host.session()
  const engine = host.engine()
  if (session === null || engine === null || signal.aborted) throw new Cancelled()
  const { transport } = session
  const size = () => `${window.innerWidth} ${window.innerHeight} ${window.devicePixelRatio}`
  const before = size()
  let hidden = document.hidden
  const onHidden = () => (hidden ||= document.hidden)
  document.addEventListener('visibilitychange', onHidden)
  // The clock suite's conditions (milestone 11 Phase 4), each undone in `finally`.
  const noFrames = cell.probe === CLOCK_PROBES.noFrames
  let blocker = 0
  let floor: ConstantSourceNode | null = null
  const audioSettings = session.audioSettings
  try {
    transport.stop()
    host.setLoop(null)
    options.setSettings(cellSettings(cell))
    // Auto's changes from here on are this cell's (a step at its song's start included).
    const changesBefore = host.quality().changes.length
    const levelStart = host.quality().current
    session.output.skipVoices = cell.probe === CLOCK_PROBES.noVoices
    host.setAudible(cell.audible === true)
    if (cell.audible === true && session.output.skipVoices) {
      // Never exact silence in the audible half: -90 dB of constant, inaudible.
      floor = new ConstantSourceNode(session.context, { offset: INAUDIBLE_LEVEL })
      floor.connect(session.context.destination)
      floor.start()
    }
    engine.seedEffects(1)
    recorder.attach()
    if (cell.segment === 'crossfade' || cell.segment === 'seamAhead') {
      const before = cell.segment === 'crossfade' ? BEFORE_SEAM_SEC : AHEAD_OF_SEAM_SEC
      await host.listen(playlist(songs, cell), WARM_UP_SEC + before + 2)
    } else {
      const song =
        cell.segment === 'dense' || cell.segment === 'controls'
          ? songs.long
          : cell.segment === 'light'
            ? songs.invention
            : songs.canon
      const loaded = session.load(song, {
        // Invention No. 8 is on channels 1 (upper staff) and 2 (lower).
        handOf: channelHandOf(song === songs.invention ? INVENTION_HANDS : DEFAULT_HAND_ASSIGNMENT),
        key: `bench:${song.id}`,
      })
      host.show(loaded)
      const onsets = loaded.notes
        .map((n) => loaded.tempoMap.tickToSeconds(n.startTick))
        .sort((a, b) => a - b)
      const busiest = densestSecond(onsets, cell.seconds ?? SEGMENT_SEC.normal)
      if (cell.segment === 'loop') {
        const tick = loaded.tempoMap.secondsToTick(busiest)
        const { bar } = loaded.barMap.tickToPosition(tick)
        host.setLoop({ startBar: bar, endBar: bar })
        transport.seekToBar(bar)
      } else {
        transport.seekToSeconds(Math.max(0, busiest - WARM_UP_SEC))
      }
      await session.play()
    }
    await wait(WARM_UP_SEC, signal)
    if (cell.segment === 'idle') {
      transport.pause()
      // Pulses and particles in flight settle.
      await wait(1.5, signal)
    }
    if (noFrames) engine.setFrozen(true)
    const stall = blockMs(cell.probe)
    if (stall !== null) blocker = window.setInterval(() => block(stall), BLOCK_EVERY_MS)
    recorder.start()
    const measuredFrom = performance.now()
    // The samples suite's probe (milestone 14): the second pass again, measured while it loads.
    // Its worst case: started paused, so a full batch at the idle limit is in flight when Play
    // is pressed and the limit drops.
    // "While playing" is the worst case: it loads at the playing limit throughout.
    const secondPass: { done: { ms: number; full: boolean } | null } = { done: null }
    const reloading = reloadsSecondPass(cell.probe)
    const afterPlay = cell.probe === SECOND_PASS_PROBES.afterPlay
    let reload: Promise<void> = Promise.resolve()
    if (reloading) {
      if (afterPlay) transport.pause()
      reload = session.output.reloadSecondPass().then((full) => {
        secondPass.done = { ms: Math.round(performance.now() - measuredFrom), full }
      })
      if (afterPlay) {
        await wait(0.05, signal)
        await session.play()
      }
    }
    /** Measures `share` of the cell: its seconds, or its frames on software WebGL. */
    const measured = async (share: number) => {
      if (!software || noFrames) return wait(measuredSec(cell) * share, signal)
      const until = performance.now() + SOFTWARE_LIMIT_SEC * 1000 * share
      const goal = recorder.frameCount + Math.ceil(SOFTWARE_FRAMES * share)
      while (recorder.frameCount < goal && performance.now() < until) await wait(0.05, signal)
    }
    if (cell.segment === 'controls') {
      await useControls(host, recorder, measuredSec(cell), signal)
    } else if (cell.segment === 'pauseResume') {
      await measured(1 / 3)
      transport.pause()
      await measured(1 / 3)
      await session.play()
      await measured(1 / 3)
    } else {
      await measured(1)
      // A slow device needs longer for enough frames (a loop or a seam would come round again).
      const extendable =
        !software &&
        !noFrames &&
        cell.segment !== 'loop' &&
        cell.segment !== 'crossfade' &&
        cell.segment !== 'seamAhead'
      const until = performance.now() + EXTRA_SEC * 1000
      while (extendable && recorder.frameCount < FEW_FRAMES && performance.now() < until) {
        await wait(0.5, signal)
      }
    }
    // The second pass still loading: measured until it's done (SECOND_PASS_LIMIT_SEC at most).
    const loadUntil = performance.now() + SECOND_PASS_LIMIT_SEC * 1000
    while (reloading && secondPass.done === null && performance.now() < loadUntil) {
      await wait(0.25, signal)
    }
    // The cell in a trace of the run (`bench:render --trace-run`): its measured time only.
    performance.measure(`pm-cell ${cellKey(cell)} r${cell.round}`, { start: measuredFrom })
    const result = recorder.stop()
    const unfinishedMs = Math.round(performance.now() - measuredFrom)
    if (reloading && secondPass.done === null) {
      // Not done: let it finish outside the measurement, so the next cell doesn't load it.
      transport.pause()
      await Promise.race([reload, wait(SECOND_PASS_SETTLE_SEC, signal)])
    }
    if (result === null || hidden || size() !== before) return null
    const second = !reloading
      ? {}
      : {
          secondPass:
            secondPass.done !== null && secondPass.done.ms <= unfinishedMs
              ? secondPass.done
              : { ms: unfinishedMs, full: false, unfinished: true },
        }
    if (cell.quality !== 'auto') return { cell, ...result, ...second }
    const { current, changes } = host.quality()
    const frameRate = cellSettings(cell).render.frameRate
    return {
      cell,
      ...result,
      auto: {
        levelStart,
        levelEnd: current,
        changes: changes.slice(changesBefore).map(({ from, to, reason }) => ({ from, to, reason })),
        budgetMs: Number(budgetMs(current, frameRate).toFixed(2)),
      },
    }
  } finally {
    window.clearInterval(blocker)
    floor?.stop()
    floor?.disconnect()
    session.output.skipVoices = false
    if (cell.segment === 'controls') {
      session.setAudioSettings(audioSettings)
      transport.setTempoPercent(100)
    }
    host.setAudible(false)
    if (noFrames) engine.setFrozen(false)
    document.removeEventListener('visibilitychange', onHidden)
    host.leaveListening()
  }
}

/** Seconds between controls in the `controls` cell: each one's effect settles before the next. */
const CONTROL_EVERY_SEC = 0.75

/**
 * The `controls` cell (milestone 11 Phase 4): every control used while playing, in turn, until
 * `seconds` are over, each timed by the recorder. Pairs undo each other, so the song plays on.
 */
async function useControls(
  host: BenchHost,
  recorder: CellRecorder,
  seconds: number,
  signal: AbortSignal,
): Promise<void> {
  const session = host.session()
  if (session === null) return
  const { transport } = session
  const audio = session.audioSettings
  const withAudio = (patch: Partial<AudioSettings>) => () =>
    session.setAudioSettings({ ...audio, ...patch })
  const currentBar = () => {
    const song = session.song
    if (song === null) return 1
    return song.barMap.tickToPosition(song.tempoMap.secondsToTick(transport.position)).bar
  }
  const actions: readonly (readonly [string, boolean, () => void])[] = [
    ['seek back 2 s', true, () => transport.seekToSeconds(transport.position - 2)],
    ['pause', false, () => transport.pause()],
    ['play', true, () => transport.play()],
    ['tempo 90 %', true, () => transport.setTempoPercent(90)],
    ['tempo 100 %', true, () => transport.setTempoPercent(100)],
    [
      'loop on',
      true,
      () => {
        const bar = currentBar()
        host.setLoop({ startBar: bar, endBar: bar + 1 })
        transport.seekToLoopStart()
      },
    ],
    ['loop off', true, () => host.setLoop(null)],
    [
      'mute right hand',
      false,
      withAudio({ hands: { ...audio.hands, right: { ...audio.hands.right, audio: 'muted' } } }),
    ],
    ['unmute right hand', false, withAudio({})],
    ['volume 50 %', false, withAudio({ master: audio.master * 0.5 })],
    ['volume back', false, withAudio({})],
    ['metronome on', true, withAudio({ metronome: { ...audio.metronome, mode: 'always' } })],
    ['metronome off', true, withAudio({})],
  ]
  const until = performance.now() + seconds * 1000
  for (let i = 0; performance.now() < until; i++) {
    const [name, replans, run] = actions[i % actions.length] as (typeof actions)[number]
    recorder.control(name, replans, run)
    await wait(CONTROL_EVERY_SEC, signal)
  }
}

/** Keeps the main thread busy for `ms`, as a long task would. */
function block(ms: number): void {
  const until = performance.now() + ms
  while (performance.now() < until) {
    // Spinning is the point.
  }
}

function playlist(songs: BenchSongs, cell: BenchCell): Playlist {
  const at = new Date(0).toISOString()
  return {
    id: 'bench',
    profileId: 'bench',
    name: 'Benchmark',
    lookId: null,
    stageId: null,
    entries: [
      { songId: songs.canonId, lookId: cell.look },
      { songId: songs.inventionId, lookId: 'builtin:neon' },
    ],
    shuffle: false,
    repeat: 'off',
    createdAt: at,
    updatedAt: at,
    lastPlayedAt: null,
  }
}

/** Waits until the tab is visible. */
async function visible(signal: AbortSignal): Promise<void> {
  while (document.hidden) await wait(0.25, signal)
}

function startUp(session: PlaybackSession): BenchRun['startUp'] {
  const at = (name: string) => {
    const entry = performance.getEntriesByName(name)[0]
    return entry === undefined ? null : Math.round(entry.startTime)
  }
  return {
    firstPaint: at('first-contentful-paint'),
    songOpened: at('pm-song'),
    samplesLoaded: at('pm-samples'),
    samplesFirst: at('pm-samples-first'),
    samplesFull: at('pm-samples-full'),
    firstFrame: at('pm-first-frame'),
    samplesFrom: { ...session.output.sources },
    serviceWorker:
      new URLSearchParams(location.search).get('sw') === 'off'
        ? 'bypassed'
        : navigator.serviceWorker?.controller
          ? 'serving'
          : 'none',
  }
}
