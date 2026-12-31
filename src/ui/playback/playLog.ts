import { watch } from 'vue'

import { anchorOf } from '@/core/play/anchorOf'
import { TakeRecorder } from '@/core/play/TakeRecorder'
import { PlayRecorder } from '@/core/stats/PlayRecorder'
import type { RecorderEvent } from '@/core/stats/RecorderEvent'
import type { RecorderWrite } from '@/core/stats/RecorderWrite'
import type { Session } from '@/core/stats/Session'

import { usePracticeStore } from '../stores/practiceStore'
import { useProfileStore } from '../stores/profileStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useStatsStore } from '../stores/statsStore'
import { usePlayingAlongStore } from '../stores/playingAlongStore'
import { packedSongHands } from './packedSongHands'
import type { PlaybackSession } from './PlaybackSession'

/** How often a playing stretch is saved, so a crash or closed tab loses at most this much. */
export const PLAY_LOG_INTERVAL_MS = 30_000
/** The sound is at most a fraction of a second behind the clock: later than this, nothing comes. */
const LATE_MS = 1000

let attached: PlaybackSession | null = null

/**
 * Feeds the shared session's transport into the play recorder and stores what it writes
 * (brief decision 70). Attached once for the page's lifetime, like the session itself; nothing
 * runs per frame — only on transport events, setup changes, a 30 s timer while playing, and tab
 * visibility.
 */
export function attachPlayLog(session: PlaybackSession): void {
  if (attached === session) return
  attached = session
  const practice = usePracticeStore()
  const profiles = useProfileStore()
  const stats = useStatsStore()
  const settings = useSettingsStore()
  const playingAlong = usePlayingAlongStore()
  const { transport } = session

  let recorder = newRecorder(null)
  let timer: ReturnType<typeof setInterval> | undefined
  // What the player plays goes into takes, one per play record, under its id (milestone 17).
  const takes = new TakeRecorder()
  let takeOf: string | null = null
  /** The records with a stored take. */
  const withTake = new Set<string>()
  let lateTimer: ReturnType<typeof setTimeout> | undefined

  /** A recorder with the current session gap and tracking state. */
  function newRecorder(last: Session | null): PlayRecorder {
    const r = new PlayRecorder(() => crypto.randomUUID(), last)
    r.setGap(stats.gapMs)
    r.setSuspended(stats.trackingSuspended, Date.now())
    return r
  }

  /** The last playback's end, for Home on a new session (milestone 9.2 D). */
  function knowLastEnd(last: Session | null, keepNewer = false): void {
    const stored = last?.endedAt ?? null
    const live = keepNewer ? stats.lastPlaybackEnd : null
    stats.lastPlaybackEnd = live !== null && (stored === null || live > stored) ? live : stored
    stats.lastEndKnown = true
  }

  /** The take follows the stretch: it starts and ends with it. */
  function followStretch(now: number): void {
    const record = recorder.currentRecord(now)
    if ((record?.id ?? null) === takeOf) return
    takeOf = record?.id ?? null
    writeLate()
    const clock = session.context.currentTime
    const { song } = session
    const { practising, recording } = playingAlong
    if (record === null || song === null || practising === null || !recording) {
      takes.end(clock)
      return
    }
    takes.start(
      {
        id: record.id,
        profileId: record.profileId,
        songId: record.songId,
        bookmarkId: record.bookmarkId,
        startedAt: record.startedAt,
        practising,
        tempoPercent: record.tempoPercent ?? 100,
        loop: record.loop ?? null,
        hands: packedSongHands(song),
        inputOffsetMs: settings.settings.midi.inputOffset,
      },
      clock,
    )
  }

  /** Takes are stored whole, whatever is found in them later (milestone 18). */
  function store(write: RecorderWrite): void {
    const { id, songId } = write.record
    const taken = takes.flush(session.context.currentTime)
    for (const take of taken) withTake.add(take.id)
    // Its tempo counts once something in it was measured, not before (decision E).
    const recorded = withTake.has(id)
    const record = recorded ? { ...write.record, keptLoops: 0 } : write.record
    stats
      .record({ ...write, record }, taken)
      .then(() => {
        if (recorded) return countMeasured(songId)
      })
      .catch((e: unknown) => console.error("[stats] Couldn't save practice:", e))
  }

  /**
   * How many times through could be measured, for the records' tempo (decision E): worked out in the
   * analysis worker, once nothing plays.
   */
  async function countMeasured(songId: string): Promise<void> {
    const { useAnalysisStore } = await import('../stores/analysisStore')
    await useAnalysisStore().countMeasured(songId)
  }

  /** A note that belongs to the take just ended: written again, once no more are coming. */
  function storeLate(): void {
    if (!takes.late) return
    clearTimeout(lateTimer)
    lateTimer = setTimeout(writeLate, LATE_MS)
  }

  /** Now, when the take after it ends or starts: only one past take is kept to write again. */
  function writeLate(): void {
    clearTimeout(lateTimer)
    if (!takes.late) return
    const late = takes.flushLate()
    const [take] = late
    if (take === undefined) return
    stats
      .recordTakes(late)
      .then(() => countMeasured(take.songId))
      .catch((e: unknown) => console.error("[stats] Couldn't save a take:", e))
  }

  function send(event: RecorderEvent): void {
    const write = recorder.handle(event)
    followStretch(event.now)
    const playing = transport.state === 'playing'
    if (stats.playbackActive !== playing) stats.playbackActive = playing
    // Playback is under way or just ended: either way the last playback is now (unless suspended).
    if (write !== null) stats.lastPlaybackEnd = event.now
    if (write !== null) store(write)
    clearInterval(timer)
    timer = recorder.playing
      ? setInterval(() => send({ type: 'tick', now: Date.now() }), PLAY_LOG_INTERVAL_MS)
      : undefined
  }

  /** The setup in effect and what it matches exactly; a change splits the record. */
  function sendSetup(): void {
    send({
      type: 'setup',
      setup: {
        ...practice.current,
        ...(playingAlong.practising === null
          ? {}
          : { practising: playingAlong.practising, silenced: playingAlong.silent !== 'none' }),
      },
      entryId: practice.now?.entryId ?? null,
      now: Date.now(),
    })
  }

  /** A load ends the stretch under way, and the next Play is a start. */
  function endForLoad(): void {
    const songId = practice.songId
    send({
      type: 'load',
      entry: songId === null ? null : { profileId: profiles.activeId, songId },
      now: Date.now(),
    })
  }

  /** What was loaded: its setup, and playing on counts at once as a start. */
  function beginLoaded(): void {
    sendSetup()
    if (transport.state === 'playing') send({ type: 'play', now: Date.now() })
  }

  function load(): void {
    endForLoad()
    beginLoaded()
  }

  session.bus.on('timelineChange', ({ reason }) => {
    const anchor = anchorOf(transport, reason)
    if (anchor !== null) takes.anchor(anchor)
    switch (reason) {
      case 'play':
      case 'pause':
      case 'stop':
      case 'end':
        send({ type: reason, now: Date.now() })
        break
    }
  })
  session.bus.on('loopWrap', () => send({ type: 'wrap', now: Date.now() }))
  session.bus.on('passStart', () => {
    const anchor = anchorOf(transport, 'wrap')
    if (anchor !== null) takes.anchor(anchor)
  })
  session.bus.on('inputNoteOn', (note) => {
    takes.noteOn(note, session.heardAt(note.atMs))
    storeLate()
  })
  session.bus.on('inputNoteOff', (note) => {
    takes.noteOff(note.midi, session.heardAt(note.atMs))
    storeLate()
  })
  session.bus.on('inputPedal', (pedal) => {
    takes.pedal(pedal.value, session.heardAt(pedal.atMs))
    storeLate()
  })

  // A load while playing ends the take and its record at once, before the player jumps to the new
  // loop: later, the old take got the jump, and a note heard just before it was lost.
  watch(() => practice.loads, endForLoad, { flush: 'sync' })
  // Registered first, so a loop change reaches the recorder (a new record) before its jump.
  watch(
    () =>
      [
        practice.current,
        practice.now?.entryId,
        playingAlong.practising,
        playingAlong.silent,
      ] as const,
    sendSetup,
  )
  // Turned off, the take ends there and keeps what it has; turned on, the next stretch has one.
  watch(
    () => playingAlong.recording,
    (on) => {
      if (on) return
      writeLate()
      takes.end(session.context.currentTime)
    },
  )
  // A load arms a start; a committed loop change's jump to the loop start is one (decision 70).
  // Loading a bookmark also jumps: that's the load's start, not another.
  watch(
    () => [practice.loads, practice.loopJump] as const,
    ([loads], [loadsBefore]) => {
      if (loads !== loadsBefore) beginLoaded()
      else send({ type: 'jump', now: Date.now() })
    },
  )
  // A new profile continues its own last session, if it was recent.
  watch(
    () => profiles.activeId,
    async () => {
      send({ type: 'stop', now: Date.now() })
      const last = await stats.lastSession()
      knowLastEnd(last)
      recorder = newRecorder(last)
      load()
    },
  )

  document.addEventListener('visibilitychange', () => {
    const now = Date.now()
    if (document.visibilityState === 'hidden') send({ type: 'hidden', now })
    else send({ type: 'visible', playing: transport.state === 'playing', now })
  })
  window.addEventListener('pagehide', () => send({ type: 'hidden', now: Date.now() }))

  // What's loaded now, then the stored last session once it's read. The recorder is kept, not
  // replaced: replacing it would re-arm a start, so a resume could count as a play.
  load()
  void stats.lastSession().then((last) => {
    recorder.continueSession(last)
    // Playback may already have started meanwhile: it is the newer end.
    knowLastEnd(last, true)
  })
  watch(
    () => stats.gapMs,
    (gap) => recorder.setGap(gap),
  )
  watch(
    () => stats.trackingSuspended,
    (suspended) => {
      const write = recorder.setSuspended(suspended, Date.now())
      followStretch(Date.now())
      if (write !== null) store(write)
    },
  )
}
