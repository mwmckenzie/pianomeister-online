import { describe, expect, it, vi } from 'vitest'

import { BUILT_IN_LOOKS } from '@/core/looks/BUILT_IN_LOOKS'
import type { Playlist } from '@/core/playlists/Playlist'
import { DEFAULT_SETTINGS } from '@/core/settings/DEFAULT_SETTINGS'
import type { PlayerSettings } from '@/core/settings/PlayerSettings'
import { withSetting } from '@/core/settings/settingValues'
import type { Stage } from '@/core/stages/Stage'
import { captureStage } from '@/core/stages/stageValues'

import {
  ListeningController,
  type ListeningHost,
  type ListeningUpdate,
} from './ListeningController'

/** 480 PPQ at 120 bpm: a song of `seconds` (one held note), plus its 0.5 s release. */
function opened(songId: string, seconds: number) {
  const endTick = seconds * 960
  return {
    entry: { songId, title: songId, composer: '' },
    song: {
      id: songId,
      title: songId,
      format: 1,
      trackCount: 1,
      noteIds: [],
      ppq: 480,
      notes: [{ midi: 60, channel: 0, startTick: 0, endTick, velocity: 80 }],
      channels: [],
      tempoEvents: [{ tick: 0, microsPerQuarter: 500_000 }],
      timeSignatureEvents: [{ tick: 0, numerator: 4, denominator: 4 }],
      pedalIntervals: [],
      durationTicks: endTick,
      durationSeconds: seconds,
    },
    handOf: () => 'right' as const,
    defaultHands: true,
    override: null,
  }
}

const ENTRY = { facts: { durationSeconds: 60 }, title: '', composer: '' }

/** The controller over a transport that only holds a position; song b's load waits for `release`. */
function setUp(
  crossfade = 2,
  lookB: string | null = null,
  stages: readonly Stage[] = [],
  ahead = false,
  samplesPending = false,
) {
  const clock = { now: 0 }
  const overlay = vi.fn<(s: unknown) => void>()
  const preview = vi.fn<(s: unknown) => void>()
  const transport = {
    position: 0,
    state: 'stopped',
    seekToSeconds: vi.fn<(s: number) => void>((s) => {
      transport.position = s
    }),
    setTempoPercent: () => {},
    songTimeAt: (): number => transport.position,
    pause: () => (transport.state = 'paused'),
    stop: () => {},
  }
  const gains = [1, 1]
  const output = {
    setDeckGain: vi.fn<(deck: 0 | 1, value: number) => number>(
      (deck, value) => (gains[deck] = value),
    ),
    crossfade: vi.fn<() => void>(),
  }
  let samplesIn = () => {}
  const samples = samplesPending
    ? new Promise<void>((resolve) => (samplesIn = resolve))
    : Promise.resolve()
  const session = {
    transport,
    output,
    ready: samples,
    context: { currentTime: 0 },
    setMuted: () => {},
    play: () => {
      transport.state = 'playing'
      return Promise.resolve()
    },
    loadTimeline: (_: unknown, __: number, at: number) => (transport.position = at),
  }
  let release = () => {}
  const gate = new Promise<void>((resolve) => (release = resolve))
  const openSong = vi.fn<(id: string) => Promise<ReturnType<typeof opened>>>(async (id) => {
    if (id === 'b') await gate
    return opened(id, 60)
  })
  const updates: ListeningUpdate[] = []
  const suspended = vi.fn<(on: boolean) => void>()
  const songPrepared = vi.fn<(loaded: { song: { id: string } }) => void>()
  // Builds ahead (milestone 11 Phase 4): two steps each; idle steps run when the test says.
  const builds: { timeline: unknown; steps: number; discard: () => void }[] = []
  const idle: (() => boolean | 'later')[] = []
  const showTimeline = vi.fn<(t: unknown, s: unknown, songs: unknown, built?: unknown) => number>(
    () => 0,
  )
  const support = ahead
    ? {
        prepareTimeline: (timeline: unknown) => {
          const build = {
            timeline,
            steps: 0,
            song: {},
            get done() {
              return build.steps >= 2
            },
            step: () => ++build.steps >= 2,
            discard: vi.fn<() => void>(),
          }
          builds.push(build)
          return build
        },
        whenIdle: (step: () => boolean | 'later') => {
          idle.push(step)
          return () => {
            const i = idle.indexOf(step)
            if (i >= 0) idle.splice(i, 1)
          }
        },
      }
    : {}
  /** Runs the idle steps queued, and any they queue, to the end. */
  const runIdle = () => {
    while (idle.length > 0) idleOnce()
  }
  /** One idle period: the first step queued, once. */
  const idleOnce = () => {
    const step = idle[0]
    if (step !== undefined && step() === true) idle.splice(idle.indexOf(step), 1)
  }
  const host = {
    ...support,
    session,
    openSong,
    entry: () => ENTRY,
    looks: () => BUILT_IN_LOOKS,
    stages: () => stages,
    deviceClass: 'desktop',
    ownSettings: () => DEFAULT_SETTINGS,
    setOverlay: overlay,
    endOverlay: () => {},
    setTrackingSuspended: suspended,
    crossfadeSec: () => crossfade,
    crossfadeCurve: () => 'sequential',
    showTimeline,
    songPrepared,
    setSeam: () => {},
    currentSettings: () => DEFAULT_SETTINGS,
    previewSettings: preview,
    reducedMotion: () => false,
    now: () => clock.now,
    update: (u: ListeningUpdate) => updates.push(u),
    markPlayed: () => {},
    random: () => 0.5,
  } as unknown as ListeningHost
  const listener = new ListeningController(host)
  const playlist: Playlist = {
    id: 'p',
    profileId: 'default',
    name: 'P',
    lookId: null,
    stageId: null,
    entries: ['a', 'b', 'c'].map((songId) => ({
      songId,
      lookId: songId === 'b' ? lookB : null,
    })),
    shuffle: false,
    repeat: 'playlist',
    createdAt: '',
    updatedAt: '',
    lastPlayedAt: null,
  }
  const loads = (id: string) => openSong.mock.calls.filter(([x]) => x === id).length
  return {
    listener,
    playlist,
    clock,
    overlay,
    preview,
    transport,
    output,
    gains,
    release,
    loads,
    updates,
    suspended,
    songPrepared,
    builds,
    idle,
    runIdle,
    idleOnce,
    showTimeline,
    samplesIn: () => samplesIn(),
  }
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
const lastOf = <T>(xs: readonly T[]): T | undefined => xs[xs.length - 1]

describe('ListeningController builds the seam ahead (milestone 11 Phase 4)', () => {
  it('builds the rebase ahead after the next song is placed, and the rebase swaps it in', async () => {
    const t = setUp(2, null, [], true)
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekToBar(SEEK_BAR_29)
    expect(t.listener.debugState().parts).toHaveLength(2)
    t.runIdle()
    const rebase = lastOf(t.builds)
    expect(rebase?.steps).toBe(2)
    // Past the seam and the ending song's release: b alone, rebased to 0, from the build.
    t.transport.position = 60.6
    t.listener.advance()
    expect(t.listener.debugState().parts.map((p) => [p.songId, p.startSec])).toEqual([['b', 0]])
    const shown = lastOf(t.showTimeline.mock.calls)
    expect(shown?.[0]).toBe(rebase?.timeline)
    expect(shown?.[3]).toBe(rebase)
    expect(rebase?.discard).not.toHaveBeenCalled()
  })

  it('a rebase not built yet in idle time is finished when shown, from the same timeline', async () => {
    const t = setUp(2, null, [], true)
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekToBar(SEEK_BAR_29)
    // One idle step: the timeline only; the engine's parts are built at the swap.
    ;(t.idle[0] as () => boolean)()
    t.transport.position = 60.6
    t.listener.advance()
    expect(t.listener.debugState().parts.map((p) => p.songId)).toEqual(['b'])
    expect(lastOf(t.showTimeline.mock.calls)?.[3]).toBeNull()
  })

  it('a seek drops the build ahead, and nothing built for an old timeline is shown', async () => {
    const t = setUp(2, null, [], true)
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekToBar(SEEK_BAR_29)
    t.runIdle()
    const rebase = lastOf(t.builds)
    await t.listener.seekBy(-40)
    expect(rebase?.discard).toHaveBeenCalled()
    expect(lastOf(t.showTimeline.mock.calls)?.[3]).not.toBe(rebase)
  })

  it('the next song is built ahead while playing, placed once built, and loaded once', async () => {
    const t = setUp(2, null, [], true)
    t.release()
    await t.listener.start(t.playlist, 0)
    t.transport.state = 'playing'
    t.transport.position = 49 // in the prepare window, 9.5 s before the seam
    t.listener.advance()
    await settle()
    expect(t.listener.debugState().parts).toHaveLength(1)
    t.listener.advance()
    t.listener.advance()
    await settle()
    expect(t.loads('b')).toBe(1)
    t.runIdle()
    expect(t.listener.debugState().parts.map((p) => [p.songId, p.startSec])).toEqual([
      ['a', 0],
      ['b', 58.5],
    ])
    const append = t.builds.find((b) => b.steps === 2)
    expect(t.showTimeline.mock.calls.some((c) => c[3] === append)).toBe(true)
  })

  it("the append is swapped in an idle period of its own, after the build's last step", async () => {
    const t = setUp(2, null, [], true)
    t.release()
    await t.listener.start(t.playlist, 0)
    t.transport.state = 'playing'
    t.transport.position = 49
    t.listener.advance()
    await settle()
    t.listener.advance()
    await settle()
    t.idleOnce() // the timeline
    t.idleOnce() // the build's first step
    t.idleOnce() // its last: built, the swap queued
    expect(t.listener.debugState().parts).toHaveLength(1)
    t.idleOnce() // the swap
    expect(t.listener.debugState().parts).toHaveLength(2)
  })

  it('an append idle time never got to is placed by the ticks before its seam (a hidden tab)', async () => {
    const t = setUp(2, null, [], true)
    t.release()
    await t.listener.start(t.playlist, 0)
    t.transport.state = 'playing'
    t.transport.position = 49
    t.listener.advance()
    await settle()
    t.transport.position = 54
    t.listener.advance()
    expect(t.listener.debugState().parts).toHaveLength(1)
    t.transport.position = 55.6 // the seam at 58.5 is under 3 s away
    t.listener.advance()
    expect(t.listener.debugState().parts.map((p) => p.songId)).toEqual(['a', 'b'])
    expect(t.loads('b')).toBe(1)
  })

  it('a seam too close to wait for is built at once', async () => {
    const t = setUp(2, null, [], true)
    t.release()
    await t.listener.start(t.playlist, 0)
    t.transport.state = 'playing'
    t.transport.position = 56 // the seam at 58.5 is 2.5 s away
    t.listener.advance()
    await settle()
    expect(t.listener.debugState().parts).toHaveLength(2)
  })
})

// Song a ends at 60.5 s (its release): the prepare window starts 12 s before that.
const SEEK_BAR_29 = 29 // 56 s: 4.5 s before the end

describe('ListeningController and the piano loading (milestone 14)', () => {
  it('a playlist started while the piano loads plays once its first pass is in', async () => {
    const t = setUp(2, null, [], false, true)
    const started = t.listener.start(t.playlist, 0)
    await settle()
    await settle()
    expect(t.transport.state).toBe('stopped')
    t.samplesIn()
    await started
    expect(t.transport.state).toBe('playing')
  })
})

describe('ListeningController seeking', () => {
  it('a seek into the prepare window loads the next song first, then lands with it placed', async () => {
    const t = setUp()
    await t.listener.start(t.playlist, 0)
    t.transport.position = 10
    const seek = t.listener.seekToBar(SEEK_BAR_29)
    // Steps meanwhile: the song plays on, and nothing is loaded twice.
    t.listener.advance()
    t.listener.advance()
    expect(t.transport.position).toBe(10)
    t.release()
    await seek
    expect(t.transport.position).toBe(56)
    const { parts, current } = t.listener.debugState()
    expect(current).toBe(0)
    expect(parts.map((p) => [p.songId, p.startSec])).toEqual([
      ['a', 0],
      ['b', 58.5],
    ])
    expect(t.loads('b')).toBe(1)
    // The seam: the next song becomes current once, announced.
    t.transport.position = 58.6
    t.listener.advance()
    t.listener.advance()
    expect(t.listener.debugState().current).toBe(1)
    expect(t.updates.filter((u) => u.announce === true)).toHaveLength(1)
    expect(t.loads('b')).toBe(1)
    expect(t.suspended.mock.calls).toEqual([[true]])
  })

  it('tells the host each song it prepares, the next one before its seam (milestone 11.5)', async () => {
    const t = setUp()
    await t.listener.start(t.playlist, 0)
    expect(t.songPrepared.mock.calls.map(([l]) => l.song.id)).toEqual(['a'])
    const seek = t.listener.seekToBar(SEEK_BAR_29)
    t.release()
    await seek
    expect(t.songPrepared.mock.calls.map(([l]) => l.song.id)).toEqual(['a', 'b'])
    // Before b is current: its cages can be made ahead of the seam.
    expect(t.listener.debugState().current).toBe(0)
  })

  it('a seek inside the crossfade starts the next song at once, still overlapping', async () => {
    const t = setUp()
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekBy(500)
    const [a, b] = t.listener.debugState().parts
    expect(t.transport.position).toBe(60)
    expect(b?.startSec).toBeCloseTo(60.1, 9)
    expect(b?.startSec).toBeLessThan(a?.endSec ?? 0)
  })

  it('a seek back keeps one next song, at its usual place', async () => {
    const t = setUp()
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekBy(500)
    await t.listener.seekBy(-40)
    expect(t.transport.position).toBe(20)
    expect(t.listener.debugState().parts.map((p) => p.startSec)).toEqual([0, 58.5])
    expect(t.loads('b')).toBe(1)
  })

  it('while both songs sound, a seek stays in the song shown, alone at full volume', async () => {
    const t = setUp()
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekToBar(SEEK_BAR_29)
    t.transport.position = 59
    t.listener.advance()
    expect(t.listener.debugState().current).toBe(1)
    t.gains.fill(0.7)
    t.output.crossfade.mockClear()
    await t.listener.seekBy(5)
    const { parts, current } = t.listener.debugState()
    expect(parts.map((p) => p.songId)).toEqual(['b'])
    expect(current).toBe(0)
    expect(t.transport.position).toBeCloseTo(5.5, 9)
    expect(t.gains).toEqual([1, 1])
    t.listener.advance()
    // The old fade is gone: nothing left to fade.
    expect(t.output.crossfade).not.toHaveBeenCalled()
  })

  it('the last of two quick seeks wins, and presses add up while the next song loads', async () => {
    const t = setUp()
    await t.listener.start(t.playlist, 0)
    t.transport.position = 45
    const first = t.listener.seekBy(5)
    const second = t.listener.seekBy(5)
    t.release()
    await Promise.all([first, second])
    expect(t.transport.seekToSeconds.mock.calls).toEqual([[55]])
    expect(t.listener.debugState().parts).toHaveLength(2)
  })

  it('a seek that was waiting does nothing once listening ended', async () => {
    const t = setUp()
    await t.listener.start(t.playlist, 0)
    const seek = t.listener.seekToBar(SEEK_BAR_29)
    t.listener.leave()
    t.release()
    await seek
    expect(t.transport.seekToSeconds).not.toHaveBeenCalled()
  })

  it('crossfade 0 keeps its short gap after a seek', async () => {
    const t = setUp(0)
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekBy(57)
    expect(t.listener.debugState().parts.map((p) => p.startSec)).toEqual([0, 61.5])
  })

  it('pausing drops a scheduled fade; playing on schedules it again', async () => {
    const t = setUp()
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekToBar(SEEK_BAR_29)
    t.listener.advance()
    expect(t.output.crossfade).toHaveBeenCalledTimes(1)
    t.transport.state = 'paused'
    t.output.setDeckGain.mockClear()
    t.listener.advance()
    expect(t.output.setDeckGain).toHaveBeenCalled()
    t.transport.state = 'playing'
    t.listener.advance()
    expect(t.output.crossfade).toHaveBeenCalledTimes(2)
  })
})

describe('ListeningController in a hidden tab (no frames)', () => {
  it('goes through seams and on to the last song from the ticks alone', async () => {
    const t = setUp()
    t.release()
    await t.listener.start(t.playlist, 0)
    t.transport.position = 50
    t.listener.advance()
    await vi.waitFor(() => expect(t.listener.debugState().parts).toHaveLength(2))
    t.transport.position = 58.6
    t.listener.advance()
    // The ending song is over: the next one alone, where it was.
    t.transport.position = 60.6
    t.listener.advance()
    expect(t.listener.debugState().parts.map((p) => p.songId)).toEqual(['b'])
    expect(t.transport.position).toBeCloseTo(2.1, 9)
    t.transport.position = 50
    t.listener.advance()
    await vi.waitFor(() => expect(t.listener.debugState().parts).toHaveLength(2))
    expect(t.listener.debugState().parts[1]?.songId).toBe('c')
  })

  it('the playlist’s stage is on at the start and stays across a seam (milestone 11.6)', async () => {
    const sofa = captureStage(withSetting(DEFAULT_SETTINGS, 'camera.tiltDeg', 62), 'sofa', 'Sofa')
    const t = setUp(2, 'builtin:neon', [sofa])
    t.release()
    await t.listener.start({ ...t.playlist, stageId: 'sofa' }, 0)
    const shown = () => t.overlay.mock.lastCall?.[0] as PlayerSettings
    expect(shown().camera.tiltDeg).toBe(62)
    await t.listener.seekToBar(SEEK_BAR_29)
    t.transport.position = 58.6
    t.listener.advance()
    t.clock.now = 60_000
    t.listener.frame()
    // Song b has its own look (Neon): the look changed, the stage didn't.
    expect(shown().camera.tiltDeg).toBe(62)
  })

  it('a missing stage plays with the player’s own', async () => {
    const t = setUp()
    t.release()
    await t.listener.start({ ...t.playlist, stageId: 'gone' }, 0)
    const shown = t.overlay.mock.lastCall?.[0] as PlayerSettings | undefined
    expect(shown?.camera.tiltDeg ?? DEFAULT_SETTINGS.camera.tiltDeg).toBe(
      DEFAULT_SETTINGS.camera.tiltDeg,
    )
  })

  it('a look that changed across a seam is there at the first frame after', async () => {
    const t = setUp(2, 'builtin:neon')
    t.release()
    await t.listener.start(t.playlist, 0)
    await t.listener.seekToBar(SEEK_BAR_29)
    t.overlay.mockClear()
    t.transport.position = 58.6
    t.listener.advance()
    expect(t.listener.easingLook).toBe(true)
    expect(t.overlay).not.toHaveBeenCalled()
    t.clock.now = 60_000
    t.listener.frame()
    expect(t.preview).not.toHaveBeenCalled()
    expect(t.overlay).toHaveBeenCalledTimes(1)
    expect(t.listener.easingLook).toBe(false)
  })

  it('finishes once when the last song ends, and frames alone move nothing on', async () => {
    const t = setUp()
    t.release()
    await t.listener.start({ ...t.playlist, repeat: 'off' }, 2)
    t.listener.advance()
    t.transport.position = 0
    t.transport.state = 'stopped'
    t.listener.frame()
    expect(t.updates.some((u) => u.finished === true)).toBe(false)
    t.listener.advance()
    t.listener.advance()
    expect(t.updates.filter((u) => u.finished === true)).toHaveLength(1)
  })
})
