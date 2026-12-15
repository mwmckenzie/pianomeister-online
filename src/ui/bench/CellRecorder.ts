import type { BenchSegment } from '@/core/bench/BenchCell'
import type {
  AudioStats,
  CellResult,
  ClockSample,
  ControlTiming,
  EarlyFrame,
  LongFrame,
  LongTasks,
} from '@/core/bench/BenchResult'
import { costStats, frameStats, percentile } from '@/core/bench/stats'
import { summarizeClock } from '@/core/bench/summarizeClock'
import { summarizeProbe } from '@/core/bench/summarizeProbe'
import { attributeTask } from '@/core/bench/attributeTask'
import type { ProbeEvent } from '@/core/probe/ProbeEvent'
import { probe } from '@/core/probe/probe'

import type { BenchHost } from './BenchHost'

interface LoafScript {
  readonly duration: number
  readonly invoker?: string
  readonly sourceFunctionName?: string
  readonly sourceURL?: string
}
type LoafEntry = PerformanceEntry & {
  readonly scripts?: readonly LoafScript[]
  readonly renderStart?: number
  readonly styleAndLayoutStart?: number
  readonly blockingDuration?: number
}

/**
 * Each long frame as a user-timing measure, so a trace of the run (`bench:render --trace-run`)
 * shows where it was and its parts: the render step's start and style and layout's, from its start.
 */
/** A long frame's parts (LongFrame), from the long-animation-frame entry. */
function longFrame(e: LoafEntry): LongFrame {
  const end = e.startTime + e.duration
  // 0: no rendering step in this frame (tasks only).
  const render = e.renderStart === undefined || e.renderStart === 0 ? end : e.renderStart
  const style =
    e.styleAndLayoutStart === undefined || e.styleAndLayoutStart === 0 ? end : e.styleAndLayoutStart
  const ms = (x: number) => Number(x.toFixed(1))
  return {
    ms: ms(e.duration),
    tasksMs: ms(render - e.startTime),
    renderMs: ms(end - render),
    styleMs: ms(end - style),
    scriptMs: ms((e.scripts ?? []).reduce((sum, x) => sum + x.duration, 0)),
    blockingMs: ms(e.blockingDuration ?? 0),
  }
}

/** A script's name as the long-task summary gives it: invoker, function, file. */
function scriptName(script: LoafScript): string {
  const file = script.sourceURL?.split('/').pop()?.split('?')[0] ?? ''
  return [script.invoker, script.sourceFunctionName, file].filter((s) => s).join(' · ')
}

/** A long frame before the window (milestone 15), from the window's start `from`. */
function earlyFrame(e: LoafEntry, from: number): EarlyFrame {
  return {
    at: Number((e.startTime - from).toFixed(1)),
    ms: Number(e.duration.toFixed(1)),
    blockingMs: Number((e.blockingDuration ?? 0).toFixed(1)),
    endsInWindow: e.startTime + e.duration > from,
    scripts: [...(e.scripts ?? [])]
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 3)
      .map((s) => ({ name: scriptName(s), ms: Math.round(s.duration) })),
  }
}

/** Long frames kept from before the window: enough for a setup and a warm-up. */
const EARLY_KEPT = 20

function markLongFrame(e: LoafEntry): void {
  const from = (at: number | undefined) =>
    at === undefined || at === 0 ? '?' : (at - e.startTime).toFixed(0)
  const name =
    `pm-long-frame ${e.duration.toFixed(0)} ms, render at ${from(e.renderStart)}, ` +
    `style at ${from(e.styleAndLayoutStart)}, blocking ${e.blockingDuration?.toFixed(0) ?? '?'}`
  performance.measure(name, { start: e.startTime, duration: e.duration })
}

/** A handover this much after the note's time is late (an exact start is a hair behind). */
const LATE_SEC = 0.005
/** Segments that play straight on: notes and motion can be checked against the song. */
const STRAIGHT: ReadonlySet<BenchSegment> = new Set(['dense', 'normal', 'light'])

/** How often the audio clock is read against the wall clock (milestone 11 Phase 4). */
const CLOCK_EVERY_MS = 100

/** Chrome's experimental output statistics, where it has them. */
interface PlaybackStats {
  readonly underrunEvents?: number
  /** Seconds. */
  readonly underrunDuration?: number
}

const ms = (seconds: number | undefined): number | null =>
  seconds === undefined || !Number.isFinite(seconds) ? null : Number((seconds * 1000).toFixed(2))

/** One reading of the audio clock against the wall clock, and what the output reports. */
function readClock(context: AudioContext): ClockSample {
  const wall = performance.now()
  const audio = context.currentTime
  const stamp = typeof context.getOutputTimestamp === 'function' ? context.getOutputTimestamp() : {}
  // Before the output has started both are 0: no reading.
  const stamped = (stamp.performanceTime ?? 0) > 0
  const stats = (context as AudioContext & { playbackStats?: PlaybackStats }).playbackStats
  return {
    wall: Number(wall.toFixed(2)),
    audio: Number(audio.toFixed(5)),
    outAudio: stamped ? Number((stamp.contextTime ?? 0).toFixed(5)) : null,
    outWall: stamped ? Number((stamp.performanceTime ?? 0).toFixed(2)) : null,
    baseLatencyMs: ms(context.baseLatency),
    outputLatencyMs: ms(context.outputLatency),
    underruns: stats?.underrunEvents ?? null,
    underrunMs: ms(stats?.underrunDuration),
  }
}

const heap = (): number | null =>
  (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ??
  null

/**
 * Records one cell: attach() before playback starts (notes are handed over ahead of time),
 * start() once the warm-up is over, stop() for the numbers.
 */
export class CellRecorder {
  private intervals: number[] = []
  private cpu: number[] = []
  private hud: number[] = []
  private motion: number[] = []
  private calls: number[] = []
  private notes: { readonly time: number; readonly now: number }[] = []
  private long: LoafEntry[] = []
  /** Long frames before start(): the song's setup and the warm-up (milestone 15). */
  private early: LoafEntry[] = []
  /** Whether the task probe was on before attach() (?stats=1), so detach() leaves it so. */
  private probeWasOn = false
  private observer: PerformanceObserver | null = null
  private sampler = 0
  private lastNow: number | null = null
  private lastSong: number | null = null
  private recording = false
  private warmUpLongest = 0
  private began = { at: 0, audio: 0, song: 0, heap: null as number | null }
  private clock: ClockSample[] = []
  private clockTimer = 0
  private droppedAtStart = 0
  /** The piano's sample counts at attach(), by where they came from (milestone 16). */
  private sourcesAtStart = { cache: 0, network: 0 }
  private controls: {
    readonly timing: Omit<ControlTiming, 'firstNoteMs'>
    /** Notes handed over before the call; the next one on is the first new note. */
    readonly notesBefore: number
    readonly audioAt: number
    readonly replans: boolean
  }[] = []

  /** `keepTrace`: keep the raw clock readings in the result (the `clock` suite). */
  constructor(
    private readonly host: BenchHost,
    private readonly segment: BenchSegment,
    private readonly refreshMs: number,
    private readonly keepTrace = false,
  ) {}

  attach(): void {
    const engine = this.host.engine()
    const session = this.host.session()
    if (engine === null || session === null) return
    engine.onFrame = (now, cpuMs) => this.frame(now, cpuMs)
    this.sourcesAtStart = { ...session.output.sources }
    this.host.setHudListener((ms) => {
      if (this.recording) this.hud.push(ms)
    })
    session.output.onNote = (time, now) => this.notes.push({ time, now })
    const types = PerformanceObserver.supportedEntryTypes
    const type = types.includes('long-animation-frame')
      ? 'long-animation-frame'
      : types.includes('longtask')
        ? 'longtask'
        : null
    if (type !== null) {
      this.observer = new PerformanceObserver((list) =>
        this.observe(list.getEntries() as LoafEntry[]),
      )
      this.observer.observe({ type })
    }
    // The task probe from the song's setup on (milestone 15): every worker message, timed.
    this.probeWasOn = probe.enabled
    probe.enable(true)
    probe.take()
    this.sampler = window.setInterval(() => {
      const info = engine.renderInfo()
      if (this.recording && info !== null) this.calls.push(info.drawCalls)
    }, 250)
  }

  start(): void {
    const session = this.host.session()
    this.host.engine()?.resetGpuTimer()
    this.lastNow = null
    this.lastSong = null
    this.recording = true
    this.began = {
      at: performance.now(),
      audio: session?.context.currentTime ?? 0,
      song: session?.transport.position ?? 0,
      heap: heap(),
    }
    this.clock = []
    this.controls = []
    this.droppedAtStart = session?.droppedNotes ?? 0
    window.clearInterval(this.clockTimer)
    if (session !== null) {
      const context = session.context
      this.clock.push(readClock(context))
      this.clockTimer = window.setInterval(() => {
        if (this.recording) this.clock.push(readClock(context))
      }, CLOCK_EVERY_MS)
    }
  }

  /**
   * Uses a control while recording (the `controls` cell, milestone 11 Phase 4) and times it.
   * `replans`: the action queues notes afresh (a seek, play, tempo, a loop), so its first new
   * note is timed.
   */
  control(action: string, replans: boolean, run: () => void): void {
    const session = this.host.session()
    if (session === null || !this.recording) return
    const { output, context } = session
    const seq = output.queuedSeq
    const audioAt = context.currentTime
    const notesBefore = this.notes.length
    const started = performance.now()
    run()
    const callMs = performance.now() - started
    this.controls.push({
      timing: {
        action,
        callMs: Number(callMs.toFixed(3)),
        stale: output.queuedBefore(seq, audioAt),
      },
      notesBefore,
      audioAt,
      replans,
    })
  }

  get frameCount(): number {
    return this.intervals.length
  }

  /** Detaches from the player, whatever happened. */
  detach(): void {
    const engine = this.host.engine()
    const session = this.host.session()
    if (engine !== null) engine.onFrame = null
    if (session !== null) session.output.onNote = null
    this.host.setHudListener(null)
    this.observer?.disconnect()
    probe.enable(this.probeWasOn)
    window.clearInterval(this.sampler)
    window.clearInterval(this.clockTimer)
    this.recording = false
  }

  stop(): Omit<CellResult, 'cell'> | null {
    const info = this.host.engine()?.renderInfo() ?? null
    const session = this.host.session()
    if (info === null || session === null) return null
    // Frames that ended just now (a long one this call waited behind) aren't delivered yet.
    if (this.observer !== null) this.observe(this.observer.takeRecords() as LoafEntry[])
    const seconds = (performance.now() - this.began.at) / 1000
    window.clearInterval(this.clockTimer)
    if (this.clock.length > 0) this.clock.push(readClock(session.context))
    const audio = this.audioStats(seconds, session.context.currentTime, session.transport.position)
    const taken = probe.take()
    const cages = this.host.engine()?.rollingTiming() ?? null
    const sources = session.output.sources
    const samplesFrom = {
      cache: sources.cache - this.sourcesAtStart.cache,
      network: sources.network - this.sourcesAtStart.network,
    }
    const result = {
      seconds,
      frames: frameStats(this.intervals, this.refreshMs),
      warmUpLongest: Number(this.warmUpLongest.toFixed(1)),
      cpu: costStats(this.cpu),
      hud: costStats(this.hud),
      gpuMs: info.gpuMs,
      longTasks: this.longTasks(taken.events),
      motionErrorP95:
        this.motion.length === 0 ? null : Number(percentile(this.motion, 95).toFixed(2)),
      audio,
      renderer: {
        drawCalls: percentile(this.calls, 50) || info.drawCalls,
        triangles: info.triangles,
        points: info.points,
        programs: info.programs,
        geometries: info.geometries,
        textures: info.textures,
        width: info.width,
        height: info.height,
        targetBytes: info.targetBytes,
      },
      heapStart: this.began.heap,
      heapEnd: heap(),
      intervals: this.intervals.map((i) => Number(i.toFixed(2))),
      probe: summarizeProbe(taken.events, taken.overflow, this.began.at),
      beforeWindow: [...this.early]
        .sort((a, b) => a.startTime - b.startTime)
        .map((e) => earlyFrame(e, this.began.at)),
      ...(cages === null ? {} : { cages }),
      ...(samplesFrom.cache + samplesFrom.network > 0 ? { samplesFrom } : {}),
      ...(this.keepTrace ? { clockTrace: this.clock } : {}),
      ...(this.controls.length > 0 ? { controls: this.controlTimings() } : {}),
    }
    this.detach()
    return result
  }

  private observe(entries: readonly LoafEntry[]): void {
    // Frames that began before the window (the setup, the warm-up) are kept apart, also when
    // their entry arrives after start(): such a stall can still drop notes in the window
    // (milestone 15). One that runs on into the window counts in it too (round 2).
    const before = this.recording ? entries.filter((e) => e.startTime < this.began.at) : entries
    if (before.length > 0) {
      this.early = [...this.early, ...before]
        .sort((a, b) => b.duration - a.duration)
        .slice(0, EARLY_KEPT)
    }
    if (!this.recording) return
    this.long.push(...entries)
    entries.forEach(markLongFrame)
  }

  private frame(now: number, cpuMs: number): void {
    const interval = this.lastNow === null ? null : now - this.lastNow
    this.lastNow = now
    if (!this.recording) {
      if (interval !== null) this.warmUpLongest = Math.max(this.warmUpLongest, interval)
      return
    }
    this.cpu.push(cpuMs)
    if (interval !== null) this.intervals.push(interval)
    if (!STRAIGHT.has(this.segment)) return
    const session = this.host.session()
    const map = session?.song?.tempoMap
    if (session === null || map === undefined) return
    const song = map.tickToSeconds(session.audibleTick()) * 1000
    if (this.lastSong !== null && interval !== null) {
      this.motion.push(Math.abs(song - this.lastSong - interval))
    }
    this.lastSong = song
  }

  private controlTimings(): ControlTiming[] {
    return this.controls.map(({ timing, notesBefore, audioAt, replans }) => {
      const first = replans ? this.notes.slice(notesBefore).find((n) => n.time >= audioAt) : null
      return {
        ...timing,
        firstNoteMs: first == null ? null : Number(((first.time - audioAt) * 1000).toFixed(1)),
      }
    })
  }

  private longTasks(events: readonly ProbeEvent[]): LongTasks | null {
    if (this.observer === null) return null
    // In the window, or begun before it and still running when it opened (milestone 15).
    const from = this.began.at
    const mine = this.long.filter((e) => e.startTime + e.duration > from)
    const longest = mine.reduce<LoafEntry | null>(
      (best, e) => (best === null || e.duration > best.duration ? e : best),
      null,
    )
    const scripts = new Map<string, number>()
    for (const script of mine.flatMap((e) => e.scripts ?? [])) {
      const name = scriptName(script)
      scripts.set(name, (scripts.get(name) ?? 0) + script.duration)
    }
    return {
      count: mine.length,
      totalMs: Math.round(mine.reduce((sum, e) => sum + e.duration, 0)),
      longestMs: Math.round(mine.reduce((max, e) => Math.max(max, e.duration), 0)),
      scripts: [...scripts]
        .map(([name, ms]) => ({ name, ms: Math.round(ms) }))
        .sort((a, b) => b.ms - a.ms)
        .slice(0, 5),
      frames: [...mine]
        .sort((a, b) => b.duration - a.duration)
        .slice(0, 3)
        .flatMap((e) => (e.renderStart === undefined ? [] : [longFrame(e)])),
      straddling: mine.filter((e) => e.startTime < from).length,
      ...(longest === null
        ? {}
        : {
            longest: attributeTask(
              {
                start: longest.startTime,
                ms: longest.duration,
                scripts: [...(longest.scripts ?? [])]
                  .sort((a, b) => b.duration - a.duration)
                  .slice(0, 3)
                  .map((x) => ({ name: scriptName(x), ms: Math.round(x.duration) })),
              },
              events,
              from,
            ),
          }),
    }
  }

  private audioStats(seconds: number, audioNow: number, songNow: number): AudioStats {
    const session = this.host.session()
    const { audio, song } = this.began
    const mine = this.notes.filter((n) => n.time >= audio && n.time < audioNow)
    const margins = mine.map((n) => n.time - n.now)
    const expected = STRAIGHT.has(this.segment)
      ? (session?.transport.notesStartingIn(song, songNow).length ?? null)
      : null
    const latency = session?.context.outputLatency
    return {
      marginMin: margins.length === 0 ? null : Number(Math.min(...margins).toFixed(4)),
      marginP5: margins.length === 0 ? null : Number(percentile(margins, 5).toFixed(4)),
      handed: mine.length,
      late: margins.filter((m) => m < -LATE_SEC).length,
      dropped: session === null ? null : session.droppedNotes - this.droppedAtStart,
      expected,
      missing: expected === null ? null : Math.max(0, expected - mine.length),
      driftMs: Number(((audioNow - audio - seconds) * 1000).toFixed(1)),
      outputLatencyMs: latency === undefined ? null : Math.round(latency * 1000),
      clock: summarizeClock(this.clock),
    }
  }
}
