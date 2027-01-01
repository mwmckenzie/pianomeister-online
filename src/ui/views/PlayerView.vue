<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'

import type { SampleProgress } from '@/audio/SampleProgress'
import type { CommandId } from '@/core/commands/CommandId'
import { panelsOver, PHONE_LANDSCAPE_TOP_BAND } from '@/core/layout/formFactorOf'
import { zoneBelow } from '@/core/zone/zoneBelow'
import { fitOctaves } from '@/core/layout/fitOctaves'
import { CALIBRATION } from '@/core/input/CALIBRATION'
import type { CalibrationResult } from '@/core/input/calibrate'
import { calibrationSong } from '@/core/input/calibrationSong'
import { PEDAL_DOWN } from '@/core/input/InputPedal'
import { noteName } from '@/core/noteName'
import type { TransportState } from '@/core/transport/TransportState'
import { commandForEvent } from '@/core/commands/shortcutBindings'
import { tempoSliderRange } from '@/core/practice/tempoSliderRange'
import type { LibraryEntry } from '@/core/library/LibraryEntry'
import { sameRange } from '@/core/practice/diffFromBookmark'
import type { MetronomeMode } from '@/core/practice/MetronomeMode'
import { summariseMeter } from '@/core/timing/summariseMeter'
import { preRollBeat } from '@/core/transport/preRollBeat'
import type { LoopRange } from '@/core/transport/LoopRange'
import type { OpenedSong } from '@/data/OpenedSong'
import { Engine } from '@/engine/Engine'
import type { EngineSong } from '@/engine/EngineSong'

import { type BenchHost, benchHostKey } from '../bench/BenchHost'
import { dayTime } from '../analysis/dayTime'
import AppIcon from '../components/AppIcon.vue'
import CalibrationHud from '../calibration/CalibrationHud.vue'
import { CalibrationRun } from '../calibration/CalibrationRun'
import IconButton from '../components/IconButton.vue'
import { formatTime } from '../format/formatTime'
import { isTypingTarget } from '../input/isTypingTarget'
import { keepsOwnKeys } from '../input/keepsOwnKeys'
import { keyCapture } from '../input/keyCapture'
import type { PlaylistTimeline } from '@/core/playlists/PlaylistTimeline'
import type { LoadedSong } from '../playback/LoadedSong'
import { RollingCagePlanner } from '../playback/RollingCagePlanner'
import { runWhenIdle } from '../playback/runWhenIdle'
import { TimelineBuild } from '../playback/TimelineBuild'
import type { RollingCageBuild } from '@/engine/model/RollingCageBuild'
import { shownLooks } from '@/core/looks/lookEditing'
import type { QualityLevel } from '@/core/settings/QualityLevel'
import { sampleOptions } from '../playback/sampleOptions'
import { loadListenBack } from '../playback/loadListenBack'
import { PlaybackSession } from '../playback/PlaybackSession'
import { judgeInput } from '../playback/judgeInput'
import { attachPlayLog } from '../playback/playLog'
import { sceneSnapshot } from '../playback/sceneSnapshot'
import { sharedSession } from '../playback/sharedSession'
import { toAudioSettings } from '../playback/toAudioSettings'
import BarBeatCounter from '../player/BarBeatCounter.vue'
import HudMenuButton from '../player/HudMenuButton.vue'
import ListeningHud from '../player/ListeningHud.vue'
import { ListeningController, type ListeningUpdate } from '../playback/ListeningController'
import { useListenBackStore } from '../stores/listenBackStore'
import { useListeningStore } from '../stores/listeningStore'
import { usePlaylistStore } from '../stores/playlistStore'
import { useHasAnalysis } from '../analysis/useHasAnalysis'
import { useStatsStore } from '../stores/statsStore'
import { playerActionsKey } from '../player/playerActionsKey'
import HudToggle from '../player/HudToggle.vue'
import HudRoundButton from '../player/HudRoundButton.vue'
import type { AppDrawerItem } from '../player/AppDrawerItem'
import PhoneAppDrawer from '../player/PhoneAppDrawer.vue'
import PhoneToolsDrawer from '../player/PhoneToolsDrawer.vue'
import PhoneToolsFaded from '../player/PhoneToolsFaded.vue'
import type { ToolsState } from '../player/ToolsState'
import { useFormFactor } from '../layout/useFormFactor'
import PlaybackPanel from '../player/PlaybackPanel.vue'
import PlayerTimeline from '../player/PlayerTimeline.vue'
import type { Playhead } from '../player/Playhead'
import { hudTextDue } from '../player/hudTextDue'
import { sameFields } from '../player/sameFields'
import PlayfieldSidebar from '../player/PlayfieldSidebar.vue'
import type { RenderStatus } from '../player/RenderStatus'
import { usePlayfieldMouse } from '../input/usePlayfieldMouse'
import { useIdleHide } from '../player/useIdleHide'
import ProfileMenu from '../player/ProfileMenu.vue'
import { protectedZone } from '../zone/protectedZone'
import { useSongMemoryStore } from '../stores/songMemoryStore'
import { layers } from '../input/layers'
import { useLoopNudge } from '../player/useLoopNudge'
import { useBookmarkSteps } from '../player/useBookmarkSteps'
import { useSaveBookmark } from '../player/useSaveBookmark'
import { overviewHostKey } from '../overview/overviewHostKey'
import { useSaveSelection } from '../overview/useSaveSelection'
import { useBookmarkStore } from '../stores/bookmarkStore'
import { useLibraryStore } from '../stores/libraryStore'
import { useMidiStore } from '../stores/midiStore'
import { usePracticeStore } from '../stores/practiceStore'
import { loopWindowFor } from '@/core/transport/loopWindowFor'
import { useProfileStore } from '../stores/profileStore'
import { useQualityStore } from '../stores/qualityStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useReducedMotion } from '../theme/useReducedMotion'
import { useToastStore } from '../stores/toastStore'
import { useUiStateStore } from '../stores/uiStateStore'
import { useCalibrationStore } from '../stores/calibrationStore'
import { usePlayingAlongStore } from '../stores/playingAlongStore'
import { useAutoQuality } from '../quality/useAutoQuality'

// Dialogs aren't needed to play: separate chunks (keeps the main bundle small), fetched when the
// player mounts (see onMounted) so the first open doesn't wait.
const loadPicker = () => import('../picker/SongPicker.vue')
const SongPicker = defineAsyncComponent(loadPicker)
const loadSettingsWindow = () => import('../settings/SettingsWindow.vue')
const SettingsWindow = defineAsyncComponent(loadSettingsWindow)
// The overview strip draws only while open (brief decision 101); like the dialogs, its chunk and
// the loop editor's are fetched when the player mounts (see onMounted).
const loadOverviewStrip = () => import('../overview/OverviewStrip.vue')
const OverviewStrip = defineAsyncComponent(loadOverviewStrip)
const loadLoopEditor = () => import('./LoopEditorView.vue')
// The perf overlay (milestone 11): only with ?perf=1 or its key.
const PerfOverlay = defineAsyncComponent(() => import('../bench/PerfOverlay.vue'))

const route = useRoute()
const router = useRouter()
const settingsStore = useSettingsStore()
const reducedMotion = useReducedMotion()
const library = useLibraryStore()
const toasts = useToastStore()
const ui = useUiStateStore()
const practice = usePracticeStore()
const midi = useMidiStore()
const playingAlong = usePlayingAlongStore()
const calibration = useCalibrationStore()
const bookmarks = useBookmarkStore()
const profiles = useProfileStore()
const listening = useListeningStore()
const playlistStore = usePlaylistStore()
const statsStore = useStatsStore()
const listenBack = useListenBackStore()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

// Engine and audio live outside Vue's reactivity; the HUD copies what it shows once per frame.
// The playback session is shared and outlives this view (brief decision 38).
let session: PlaybackSession | null = null
let engine: Engine | null = null
// Auto (milestone 11 Phase 3b): the level the engine draws, the governor, the probe.
const qualityStore = useQualityStore()
const autoQuality = useAutoQuality({
  engine: () => engine,
  session: () => session,
  canvas: () => canvas.value,
  benching: () => benching,
})
let resizeObserver: ResizeObserver | null = null
let stopProgress: (() => void) | null = null
let hudFrame = 0
let unmounted = false
/** The stored bar to start at, read with the start entry. */
let stoppedBar: number | null = null
let stopBarWatch: (() => void) | null = null
let stopInput: (() => void) | null = null
/** Listening mode (milestone 9.5): plays a playlist through the same session and engine. */
let listener: ListeningController | null = null

const entry = shallowRef<LibraryEntry | null>(null)
const loaded = shallowRef<LoadedSong | null>(null)
/** The first pass of piano samples is in: every key plays (milestone 14). */
const samplesReady = ref(false)
/** The full piano is in (the bench waits for it). */
const samplesFull = ref(false)
/**
 * Play pressed before the samples are ready: playback starts by itself once they are, from where
 * the playhead is (milestone 11 Phase 1c). Play again, Esc, a seek or another song cancel it.
 */
const waitingToPlay = ref(false)
const sampleProgress = ref<SampleProgress>({ stage: 'loading', loaded: 0, total: 0 })
const error = ref('')

const pickerOpen = ref(false)
const pickerLoaded = ref(false)
const settingsOpen = ref(false)
const settingsLoaded = ref(false)
/** Playback options (milestone 11 Phase 1d): one docked panel, opened from the right column. */
const playbackOpen = ref(false)

// Before Home opens on a new session (milestone 9.2 D): plain dialogs and popovers close.
watch(
  () => ui.closeOverlays,
  () => {
    pickerOpen.value = false
    settingsOpen.value = false
    playbackOpen.value = false
  },
)

/** Tempo and loop are the practice store's: a loaded bookmark's are temporary (decision 69). */
const tempoPercent = computed({
  get: () => practice.current.tempoPercent,
  set: (value: number) => practice.setTempo(value),
})
const loop = computed(() => practice.current.loop)
/** Playback options' Loop range while the loop is off (the last one set, else bars 1–4). */
const loopDraft = shallowRef<LoopRange>({ startBar: 1, endBar: 4 })

/*
 * The right column's toggles always toggle (milestone 11 Phase 1d fix): what they bring back is
 * remembered per song across reloads (songMemoryStore), with a fallback when there's nothing.
 */
const songMemory = useSongMemoryStore()
watch(
  () => [practice.songId, practice.current.tempoPercent] as const,
  ([songId, tempo]) => {
    if (songId !== null && tempo !== 100 && !practice.isApart)
      songMemory.remember(songId, { tempo })
  },
)
watch(
  () => [practice.songId, practice.current.loop] as const,
  ([songId, range]) => {
    if (songId !== null && range !== null && !practice.isApart)
      songMemory.remember(songId, { loop: range })
  },
)

/*
 * What the HUD shows, in parts. Each is written only when it changes, so only what reads it
 * renders: one object for everything, new every frame, rendered the whole player each frame
 * (milestone 11 Phase 1c).
 */
const hudState = ref<TransportState>('stopped')
/** Bar, beat and the beat dots: checked every frame, as they go with the click. */
const hudCount = shallowRef({
  bar: 0,
  beat: 1,
  beats: 4,
  /** In a count-in: the counter shows its target bar dimmed, the dots count its beats. */
  preRoll: false,
  dotBeat: 1,
  dotBeats: 4,
})
/** Time and bpm: at most 12 times a second while playing (hudTextDue). */
const hudText = shallowRef({ time: '0:00', songBpm: 0, currentBpm: 0 })
let hudTextAt = -Infinity
/** The song tick, every frame: read through `playhead`, never by this view's own render. */
const playheadTick = shallowRef(0)
const playhead: Playhead = {
  get tick() {
    return playheadTick.value
  },
  get position() {
    return Math.min(1, Math.max(0, playheadTick.value / endTick.value))
  },
}
/** The pointer is over the app menu or the playback block: they never hide then. */
const overMenu = ref(false)
const overPlayback = ref(false)
const overStrip = ref(false)
/** Keyboard focus is on a playfield panel control. */
const focusInSidebar = ref(false)

// Decision 64: while playing, the app menu and the playback block (transport and toggles) fade
// out after the chosen idle time. The timeline and all the info text stay.
const controlsHidden = useIdleHide(
  () => {
    const { hideControls, hideControlsAfter } = settingsStore.settings.appearance
    return hideControls ? hideControlsAfter * 1000 : null
  },
  () =>
    hudState.value === 'playing' &&
    !overMenu.value &&
    !overPlayback.value &&
    !overStrip.value &&
    !focusInSidebar.value &&
    !pickerOpen.value &&
    !settingsOpen.value &&
    !playbackOpen.value,
)

/*
 * Milestone 13: the form factor. On a phone held sideways the two icon columns collapse into
 * round buttons that open drawers (decision 3); on phones and tablets upright too, panels open
 * over the player instead of beside it, and opening one pauses playback (decision 4).
 */
const form = useFormFactor()
const phoneLandscape = computed(() => form.value === 'phone-landscape')
const phonePortrait = computed(() => form.value === 'phone-portrait')
/** Either way round, a phone's HUD has the round buttons and drawers instead of the columns. */
const phoneHud = computed(() => phoneLandscape.value || phonePortrait.value)
/**
 * A phone held upright fits the keyboard to the song in whole octaves, unless Full 88 is on in
 * Playback options (milestone 13, rule 8); every other layout shows all 88 keys.
 */
const songOctaves = computed(() => {
  // Calibrating: its key in the middle.
  if (calibration.running) return fitOctaves([CALIBRATION.midi - 12, CALIBRATION.midi + 11])
  const song = loaded.value
  return song === null ? null : fitOctaves(song.notes.map((note) => note.midi))
})
const keyFit = computed(() => (phonePortrait.value && !ui.full88 ? songOctaves.value : null))
const keyFitLabel = computed(() => {
  const fit = songOctaves.value
  return phonePortrait.value && fit !== null
    ? `${noteName(fit.low)}–${noteName(fit.high)}`
    : undefined
})
watch(keyFit, (fit) => engine?.setKeyFit(fit))
const overPanels = computed(() => panelsOver(form.value))
const appDrawerOpen = ref(false)
const toolsDrawerOpen = ref(false)
/** The profile switcher, opened from its menu item or the phone drawer's "Me · switch". */
const profileOpen = ref(false)
// Playing, once the controls auto-hide: the app drawer closes itself back to its button; the
// tools drawer stays open but fades to its button and three tools (PhoneToolsFaded).
watch(controlsHidden, (hidden) => {
  if (hidden) appDrawerOpen.value = false
})
// One drawer at a time: opening one shuts the other.
watch(appDrawerOpen, (open) => {
  if (open) toolsDrawerOpen.value = false
})
watch(toolsDrawerOpen, (open) => {
  if (open) appDrawerOpen.value = false
})
watch(phoneHud, (phone) => {
  if (phone) return
  appDrawerOpen.value = false
  toolsDrawerOpen.value = false
})
/** The tools drawer's card: open and not faded. */
const toolsCardOpen = computed({
  get: () => toolsDrawerOpen.value && !controlsHidden.value,
  set: (open: boolean) => (toolsDrawerOpen.value = open),
})
/** A panel over the player (decision 4): playback pauses while it's open. */
const panelOverPlayer = computed(
  () =>
    overPanels.value &&
    (playbackOpen.value || ui.sidebarOpen || profileOpen.value || pickerOpen.value),
)
watch(panelOverPlayer, (open) => {
  if (!open) return
  waitingToPlay.value = false
  if (session?.transport.state === 'playing') session.transport.pause()
})
/** Closes whichever panel is over the player (a tap on the dimmed player beside it). */
function closePanelOver(): void {
  playbackOpen.value = false
  ui.sidebarOpen = false
  profileOpen.value = false
}

/** Tracks focus within the playfield panel (focusout to a child is followed by a focusin). */
function trackSidebarFocus(event: FocusEvent): void {
  const panel = event.currentTarget as HTMLElement
  focusInSidebar.value =
    event.type === 'focusin' || panel.contains(event.relatedTarget as Node | null)
}

const title = computed(() => entry.value?.title ?? '')
const composer = computed(() => entry.value?.composer ?? '')
/**
 * On a phone held sideways the playing-along line takes the composer's line: one more line would push
 * bar:beat down into the protected zone.
 */
const composerShown = computed(
  () =>
    composer.value !== '' &&
    !listeningBack.value &&
    !(phoneLandscape.value && playingAlong.line !== null),
)
/** What's playing now, under the composer (decision 60): a bookmark, Full song, or the setup. */
const nowPlaying = computed(() => practice.now)
/** The custom line's hover hint, with the key in effect for Save as bookmark. */
const customHint = computed(() => {
  const key = shortcutLabel('saveBookmark')
  return key === ''
    ? 'Doesn’t match a bookmark · Save as bookmark to keep it'
    : `Doesn’t match a bookmark · press ${key} to save it`
})
const length = computed(() => formatTime(loaded.value?.song.durationSeconds ?? 0))
const barCount = computed(() => loaded.value?.barMap.barCount ?? 0)
const firstBar = computed(() => loaded.value?.barMap.firstBar ?? 1)
const lastBar = computed(() => Math.max(firstBar.value, barCount.value))
const endTick = computed(() => Math.max(1, loaded.value?.song.durationTicks ?? 1))
/** Slot widths of the bar:beat counter: the highest bar number and the largest beat count. */
const barDigits = computed(() => String(lastBar.value).length)
const beatDigits = computed(() => {
  const map = loaded.value?.barMap
  if (map === undefined) return 1
  const most = Math.max(...summariseMeter(map).runs.map((r) => Number.parseInt(r.meter, 10)))
  return String(Number.isFinite(most) ? most : 4).length
})
const tempoChanged = computed(() => tempoPercent.value !== 100)
const handsLabel = computed(() => {
  const notes = loaded.value?.notes
  if (notes === undefined) return ''
  const right = notes.filter((n) => n.hand === 'right').length
  return `R ${right} notes · L ${notes.length - right} notes`
})
const playLabel = computed(() => {
  if (waitingToPlay.value) return 'Waiting for piano samples (press to cancel)'
  return hudState.value === 'playing' ? 'Pause' : 'Play'
})
const sampleStatus = computed(() => {
  if (samplesFull.value) return 'loaded'
  // The second pass loading (or the first pass kept): quiet until the full piano takes over.
  if (samplesReady.value) return 'Basic piano'
  const { loaded: done, total } = sampleProgress.value
  return total > 0 ? `loading ${done}/${total}` : 'loading…'
})
/** Bar lines on the timeline: every bar, or every 2nd, 4th… bar so at most 64 show. */
const barTicks = computed(() => {
  const map = loaded.value?.barMap
  if (map === undefined) return []
  const first = Math.max(1, firstBar.value)
  let step = 1
  while ((barCount.value - first + 1) / step > 64) step *= 2
  const ticks: number[] = []
  for (let bar = first + step; bar <= barCount.value; bar += step) {
    ticks.push(map.barStartTick(bar) / endTick.value)
  }
  return ticks
})
const loopRegion = computed(() => {
  const range = loop.value
  const map = loaded.value?.barMap
  if (range === null || map === undefined) return null
  return {
    from: map.barStartTick(range.startBar) / endTick.value,
    to: Math.min(1, map.barEndTick(range.endBar) / endTick.value),
    startBar: range.startBar,
    endBar: range.endBar,
  }
})

function barAt(fraction: number): number {
  const map = loaded.value?.barMap
  if (map === undefined) return 1
  return Math.min(lastBar.value, map.tickToPosition(fraction * endTick.value).bar)
}

/**
 * Opens a song (the library's start song on arrival, or one chosen in the picker), then
 * attaches the playback session. The order matters on a first visit: creating the session
 * starts ~230 sample downloads, and the song's manifest and MIDI requests would otherwise
 * queue behind them, leaving the player empty for seconds on a slow connection.
 */
/** Counts the openings: only the newest shows its song, however long an older one took to read. */
let openings = 0

/**
 * Opens a song with a bookmark (or Full song); false if that failed or another opening overtook
 * it. An explicit choice (`songId` given, or a "Load"
 * requested elsewhere) always loads fresh; arriving back at the player keeps what's loaded,
 * temporary changes included.
 */
async function openSong(songId?: string, bookmarkId: string | null = null): Promise<boolean> {
  const turn = ++openings
  bookmarkSteps.giveWay()
  // At once, not when the song is in: a nudge still waiting would land on the old loop first.
  loopNudge.cancel()
  // Any song opened normally (picker, Library, a bookmark, Resume) ends listening (9.5 C7).
  if (listening.active) listener?.leave()
  const fresh = practice.takeFreshLoad() || songId !== undefined
  error.value = ''
  cancelWaitToPlay()
  let opened: OpenedSong | null = null
  let chosen: string | null = bookmarkId
  try {
    const open = async () => {
      const target: { songId: string; bookmarkId: string | null; bar?: number } =
        songId === undefined ? await library.startEntry() : { songId, bookmarkId }
      return { target, opened: await library.openSong(target.songId) }
    }
    // Bookmarks are needed only once the song is shown.
    const [, read] = await Promise.all([bookmarks.refresh(), open()])
    if (turn !== openings) return false
    chosen = read.target.bookmarkId
    stoppedBar = read.target.bar ?? null
    opened = read.opened
  } catch (e) {
    if (turn !== openings) return false
    showError(e instanceof Error ? e.message : String(e))
    console.error("[player] Couldn't open the song:", e)
  }
  if (unmounted) return false
  // Only now: started earlier, the samples' downloads and decoding hold up reading the song by
  // about a second at CPU 4× (milestone 11 Phase 1c).
  const playback = session ?? attachSession()
  if (opened !== null) {
    const kept = showSong(playback, opened, chosen, fresh)
    // Starting up: back where playback last stopped (inside the loop, decision 8), so Welcome's
    // backdrop and Resume are there (m7-7 decision 6). A song kept as it was keeps its place.
    if (!kept && songId === undefined && stoppedBar !== null) {
      playback.transport.seekToBar(stoppedBar)
    }
    // Opened while listening back (the picker, another profile): the address follows. One that
    // couldn't be opened leaves the listening as it was.
    if (route.name === 'listen') void router.push({ name: 'player' })
  }
  // The picker lists the whole library: load it now, so its keys work the moment it opens.
  if (!library.loaded) void library.refresh().catch(() => undefined)
  return opened !== null
}

/** A start-up time for the benchmark (milestone 11). */
function markOnce(name: string): void {
  if (performance.getEntriesByName(name).length === 0) performance.mark(name)
}

function attachSession(): PlaybackSession {
  const playback = sharedSession()
  session = playback
  attachPlayLog(playback)
  judgeInput(playback)
  autoQuality.attachSession(playback)
  // Remember where playback stopped, for Welcome's Resume (m7-7 decision 6).
  stopBarWatch = playback.bus.on('timelineChange', ({ reason }) => {
    if (reason === 'pause' || reason === 'stop' || reason === 'end') rememberBar()
    if (reason === 'seek' || reason === 'stop' || reason === 'song') cancelWaitToPlay()
    // At rest, the scene and the HUD draw when something changes.
    engine?.setPlaying(playback.transport.state === 'playing')
    engine?.invalidate()
    wakeHud()
  })
  // The player's MIDI keyboard (milestone 17): its keys on the 3D keyboard, and the remembered
  // device opened again.
  const inputOn = playback.bus.on('inputNoteOn', ({ midi: key, velocity }) =>
    engine?.setInputKey(key, true, velocity),
  )
  const inputVerdict = playback.bus.on('inputVerdict', ({ midi: key, verdict }) =>
    engine?.markInputKey(key, verdict),
  )
  const inputOff = playback.bus.on('inputNoteOff', ({ midi: key }) =>
    engine?.setInputKey(key, false),
  )
  const inputPedal = playback.bus.on('inputPedal', ({ value }) =>
    engine?.setInputPedal(value >= PEDAL_DOWN),
  )
  stopInput = () => {
    inputOn()
    inputPedal()
    inputOff()
    inputVerdict()
  }
  engine?.setKeyEffectsFrom(keyEffectsFrom.value)
  if (midi.connected) engine?.enableInput()
  engine?.setInputPedal(midi.pedalDown)
  for (const key of midi.held) engine?.setInputKey(key, true)
  playback.echo.setOn(settingsStore.settings.midi.echo)
  midi.attach(playback.bus)
  void midi.resume()
  playback.onTick = () => {
    if (!listening.active) return
    listener?.advance()
    if (listener?.easingLook === true) wakeHud()
  }
  if (loop.value !== null) loopDraft.value = loop.value
  applyPractice()
  stopProgress = playback.onSampleProgress((progress) => (sampleProgress.value = progress))
  void playback.full.then((full) => {
    if (!full || unmounted) return
    samplesFull.value = true
  })
  playback.ready.then(
    () => {
      samplesReady.value = true
      if (waitingToPlay.value && !unmounted && !listening.active) {
        waitingToPlay.value = false
        withShownLoop(() => void playOnceAwake(playback))
      }
    },
    (e: unknown) => showError(`Samples failed to load: ${String(e)}`),
  )
  return playback
}

/**
 * Sets the song up with its hand assignment and meter override. If the shared session already
 * has exactly that (back from the library without changes), it is kept, position and all.
 */
function showSong(
  playback: PlaybackSession,
  opened: OpenedSong,
  requestedBookmarkId: string | null,
  fresh: boolean,
): boolean {
  const songId = opened.entry.songId
  // A bookmark that's gone (deleted, another profile's, another song's) loads Full song.
  const bookmarkId =
    requestedBookmarkId !== null && bookmarks.byId.get(requestedBookmarkId)?.songId === songId
      ? requestedBookmarkId
      : null
  const sameEntry = !fresh && practice.songId === songId && practice.bookmarkId === bookmarkId
  loopNudge.cancel()
  // The hands themselves, not where they came from: a detection that changes nothing keeps the
  // song as it is loaded.
  const noteHands = opened.song.notes.map((n) => opened.handOf(n)?.[0] ?? '-').join('')
  const key = JSON.stringify([songId, noteHands, opened.override])
  const current = playback.song
  const sameSong = playback.songKey === key && current !== null
  // Back from a time through: the song comes again, where playback last stopped.
  const wasAway = isListenBack(playback)
  endListenBack(playback)
  const prepared = sameSong
    ? current
    : playback.load(opened.song, { handOf: opened.handOf, override: opened.override, key })
  entry.value = opened.entry
  loaded.value = prepared
  markOnce('pm-song')
  const map = prepared.barMap
  // Loading another song or bookmark drops temporary changes; coming back keeps them.
  if (!sameEntry) {
    practice.load(songId, bookmarkId, {
      first: map.firstBar,
      last: Math.max(map.firstBar, map.barCount),
    })
  }
  loopDraft.value = loop.value ?? { startBar: map.firstBar, endBar: Math.min(map.barCount, 4) }
  const remembered = songMemory.forSong(songId).loop
  if (loop.value === null && remembered !== undefined) loopDraft.value = remembered
  applyPractice()
  // Starting up, with the bar playback last stopped at: closed without playing, it's still known.
  void library.setLastOpened(songId, bookmarkId, stoppedBar).then((saved) => {
    if (!saved) showError(library.error)
  })
  showOnHighway(prepared)
  syncEngineLoop()
  return sameEntry && !wasAway
}

// ── Listening back (milestone 20) ────────────────────────────────────────────────────────────
/** A time through is in the song's place: nothing is logged, recorded or saved. */
const listeningBack = computed(() => listenBack.current !== null)
const listenBackLine = computed(() => {
  const to = listenBack.current
  return to === null ? '' : `Listening back · ${dayTime(to.at)} · ${Math.round(to.tempoPercent)}%`
})
/** The session's key for one. */
const LISTEN_BACK = 'listen:'
const isListenBack = (playback: PlaybackSession) =>
  playback.songKey?.startsWith(LISTEN_BACK) === true

/** The address of the time through to listen to, if it's one. */
const listenAddress = () => (route.name === 'listen' ? route.fullPath : null)

/**
 * Opens the time through the address names, in the song's place. It plays at once if its ▶ was
 * pressed; come back to, or after a reload, it waits at its start.
 */
async function openListenBack(): Promise<void> {
  const turn = ++openings
  bookmarkSteps.giveWay()
  loopNudge.cancel()
  cancelWaitToPlay()
  if (listening.active) listener?.leave()
  // What was playing ends here, as it is: it was practice.
  if (session?.transport.state === 'playing') session.transport.pause()
  const isAsked = listenBack.takeAsked(route.fullPath)
  const { songId, takeId, pass, bar } = route.params
  const time = { takeId: String(takeId), pass: Number(pass), startBar: Number(bar) }
  const found = await loadListenBack(String(songId), time).catch((e: unknown) => {
    console.error("[player] Couldn't open the time through:", e)
    return null
  })
  if (turn !== openings || unmounted) return
  if (found === null) {
    toasts.show("Couldn't open this time through", 'error')
    await router.replace({ name: 'player' })
    if (loaded.value === null) void openSong()
    return
  }
  const { entry: from, back } = found
  statsStore.trackingSuspended = true
  listenBack.current = { at: back.at, tempoPercent: back.tempoPercent }
  practice.startApart()
  const playback = session ?? attachSession()
  playback.transport.setLoop(null)
  const prepared = playback.load(back.song, {
    handOf: back.handOf,
    key: `${LISTEN_BACK}${back.song.id}`,
  })
  entry.value = from
  loaded.value = prepared
  loopDraft.value = back.bars
  applyPractice()
  showOnHighway(prepared)
  syncEngineLoop()
  if (!library.loaded) void library.refresh().catch(() => undefined)
  if (isAsked) startAsked(playback)
}

/** As if Play were pressed: at once, or when the piano is there. */
function startAsked(playback: PlaybackSession): void {
  if (samplesReady.value) {
    void playOnceAwake(playback)
    return
  }
  waitingToPlay.value = true
  void playback.unlock()
}

/** The sound can take a moment to wake up: gone back or on by then, nothing may start playing. */
async function playOnceAwake(playback: PlaybackSession): Promise<void> {
  const turn = openings
  await playback.unlock()
  if (turn === openings && !unmounted) playback.transport.play()
}

/** The player's own setup and its tracking are back; the song comes with the next load. */
function endListenBack(playback: PlaybackSession): void {
  if (!listeningBack.value) return
  // While it still counts as listening back: where it stops is no bar to remember.
  if (playback.transport.state === 'playing') playback.transport.stop()
  cancelWaitToPlay()
  playback.transport.setLoop(null)
  listenBack.current = null
  practice.endApart()
  statsStore.trackingSuspended = benching
}

/** Back to the analysis page as it was; opened from a link, or after a reload, to its passage. */
function leaveListenBack(): void {
  const before = router.options.history.state.back
  if (typeof before === 'string' && before.startsWith('/analysis/')) router.back()
  else {
    void router.replace({
      name: 'analysis',
      params: { songId: route.params.songId },
      query: { passage: route.query.passage },
    })
  }
}

/** Esc closes what is open over or beside the playfield first. */
function escapeListenBack(event: KeyboardEvent): void {
  // Open panels take it themselves.
  if (layers.anyOpen() || playbackOpen.value || profileOpen.value) return
  event.preventDefault()
  if (ui.sidebarOpen) ui.sidebarOpen = false
  else if (appDrawerOpen.value || toolsDrawerOpen.value) {
    appDrawerOpen.value = false
    toolsDrawerOpen.value = false
  } else leaveListenBack()
}

/** Commands for the song itself: its bookmarks and their loops. */
const OF_THE_SONG = new Set<CommandId>([
  'saveBookmark',
  'openLoopEditor',
  'previousBookmark',
  'nextBookmark',
  'revertBookmark',
])

// Home, the picker, the browser's Back: the address says what is in the player.
watch(listenAddress, (address) => {
  if (engine === null) return
  if (address !== null) void openListenBack()
  else if (listeningBack.value) {
    session?.transport.pause()
    void openSong()
  }
})

/** The playlist timeline on the highway, with its songs (listening mode), for its cages. */
let shownTimeline: { timeline: PlaylistTimeline; songs: readonly LoadedSong[] } | null = null

function showOnHighway(prepared: LoadedSong): void {
  shownTimeline = null
  engine?.setSong({ ...engineSongFor(prepared), rolling: true })
  planCages()
}

function engineSongFor(prepared: LoadedSong): EngineSong {
  return {
    notes: prepared.notes,
    ppq: prepared.song.ppq,
    barMap: prepared.barMap,
    pedalIntervals: prepared.pedalIntervals,
    endTick: prepared.song.durationTicks,
    handCages: prepared.handCages,
  }
}

const cagePlanner = new RollingCagePlanner()

/** The planner's settings, as a key: a plan is for one song and these. */
function rollingKey(): string {
  const c = settingsStore.settings.handCages
  return [c.comfortSpan, c.maxStretch, c.balance, c.minWidth].join()
}

/**
 * Plans the loaded song's rolling hand cages in the worker (milestone 11.5) when they're shown;
 * the engine draws none until the plan arrives. A plan that arrives after the song or the
 * planner settings changed is dropped (a newer one is on its way).
 */
function planCages(): void {
  // The calibration's notes are on the highway; the song's cages are planned when it's back.
  if (calibration.running) return
  if (listening.active && shownTimeline !== null) {
    void planTimelineCages()
    return
  }
  const prepared = loaded.value
  const cages = settingsStore.settings.handCages
  if (prepared === null || !cages.show || cages.style !== 'rolling') return
  const key = rollingKey()
  // A loop is planned as its own passage (plan question 6): its plan replaces the song's inside
  // it, and its Next repeats copy it.
  const range = loop.value
  const region =
    range === null
      ? null
      : {
          startTick: prepared.barMap.barStartTick(range.startBar),
          endTick: prepared.barMap.barEndTick(range.endBar),
        }
  // Built in the worker, the loop's plan spliced in there (milestone 15): only placed here.
  cagePlanner
    .build(prepared, cages, region)
    .then((build) => {
      if (loaded.value !== prepared || rollingKey() !== key || loopKey() !== keyOf(range)) return
      if (calibration.running) return
      engine?.setRollingCages(build)
    })
    .catch((e: unknown) => console.warn('Rolling cages could not be planned', e))
}

/**
 * A playlist timeline's rolling cages (milestone 11.5, plan question 10): each song's own plan
 * (cached per song), placed on the timeline as its notes are. A plan for a timeline that is no
 * longer shown, or for other settings, is dropped.
 */
/** Resolves once they're placed (a test waits for it). */
function planTimelineCages(): Promise<void> {
  const shown = shownTimeline
  const cages = settingsStore.settings.handCages
  if (shown === null || !cages.show || cages.style !== 'rolling') return Promise.resolve()
  const key = rollingKey()
  return Promise.all(shown.songs.map((song) => cagePlanner.build(song, cages)))
    .then((builds) => {
      if (shownTimeline !== shown || rollingKey() !== key || calibration.running) return
      engine?.setRollingTimeline(rollingPlacements(shown.timeline, builds))
    })
    .catch((e: unknown) => console.warn('Rolling cages could not be planned', e))
}

/** Each song's rolling cages placed on the timeline. */
function rollingPlacements(timeline: PlaylistTimeline, builds: readonly RollingCageBuild[]) {
  return timeline.placements.flatMap((placement, i) => {
    const build = builds[i]
    return build === undefined ? [] : [{ build, ...placement }]
  })
}

/** A timeline built ahead, its rolling cages placed on it before its swap (Phase 4). */
function prepareTimeline(
  timeline: PlaylistTimeline,
  songs: readonly LoadedSong[],
): TimelineBuild<readonly RollingCageBuild[]> | null {
  const inner = engine?.prepareSong(engineSongOf(timeline))
  if (inner === undefined) return null
  const cages = settingsStore.settings.handCages
  const plans =
    cages.show && cages.style === 'rolling'
      ? Promise.all(songs.map((song) => cagePlanner.build(song, cages)))
      : null
  return new TimelineBuild<readonly RollingCageBuild[]>(
    inner,
    plans,
    (p) => engine?.setRollingTimeline(rollingPlacements(timeline, p), inner) ?? false,
    rollingKey(),
    rollingKey,
  )
}

/**
 * A playlist's next song, queued: its rolling cages are built now (milestone 11.5; in the worker
 * since milestone 15), so the seam only places them on the timeline.
 */
function prepareTimelineCages(song: LoadedSong): void {
  const cages = settingsStore.settings.handCages
  if (!cages.show || cages.style !== 'rolling') return
  cagePlanner
    .build(song, cages)
    .catch((e: unknown) => console.warn('Rolling cages could not be planned', e))
}

const keyOf = (range: LoopRange | null) =>
  range === null ? '' : `${range.startBar}-${range.endBar}`
/** The loop the plan is for, as a key: a plan for another loop is dropped. */
const loopKey = () => keyOf(loop.value)

// One string, so the watch runs only when one of them changes (milestone 15: an array is new
// each time, so every settings write planned and placed the cages again).
watch(
  () =>
    [
      settingsStore.settings.handCages.show,
      settingsStore.settings.handCages.style,
      rollingKey(),
      loopKey(),
    ].join('|'),
  planCages,
)

/** A timeline as the engine takes it, one object per timeline: a build ahead is matched by it. */
const engineSongs = new WeakMap<PlaylistTimeline, EngineSong>()
function engineSongOf(timeline: PlaylistTimeline): EngineSong {
  let song = engineSongs.get(timeline)
  if (song === undefined) {
    song = {
      notes: timeline.notes,
      ppq: timeline.ppq,
      barMap: timeline.song.barMap,
      pedalIntervals: timeline.pedalIntervals,
      endTick: timeline.song.endTick,
      handCages: timeline.handCages,
      rolling: true,
    }
    engineSongs.set(timeline, song)
  }
  return song
}

function listenerFor(playback: PlaybackSession): ListeningController {
  listener ??= new ListeningController({
    session: playback,
    openSong: (songId) => library.openSong(songId),
    entry: (songId) => library.entries.find((e) => e.songId === songId),
    // With their changes, under the pins: a pin wins in a playlist's look too (fix(m9)).
    looks: () => shownLooks(settingsStore.looks),
    stages: () => settingsStore.stages.saved,
    deviceClass: settingsStore.deviceClass,
    ownSettings: () => settingsStore.ownSettings(),
    setOverlay: (next) => settingsStore.setOverlay(next),
    endOverlay: () => settingsStore.endOverlay(),
    setTrackingSuspended: (on) => (statsStore.trackingSuspended = on || benching),
    crossfadeSec: () => settingsStore.settings.audio.crossfade,
    crossfadeCurve: () => settingsStore.settings.audio.crossfadeCurve,
    songPrepared: prepareTimelineCages,
    showTimeline: (timeline, shiftTicks, songs, built) => {
      const started = performance.now()
      engine?.setSong(
        engineSongOf(timeline),
        shiftTicks === null ? null : { shiftTicks },
        built instanceof TimelineBuild ? built.inner : (built ?? null),
      )
      engine?.setLoop(null)
      // The next song placed on the timeline: a crossfade seam, a safe point for Auto.
      if (shiftTicks !== null) autoQuality.seam()
      shownTimeline = { timeline, songs }
      // Placed on the build ahead already, with today's planner settings: nothing to do.
      if (!(built instanceof TimelineBuild && built.placedKey === rollingKey())) {
        void planTimelineCages()
      }
      return performance.now() - started
    },
    // The seam's timelines, built ahead between frames (milestone 11 Phase 4).
    prepareTimeline,
    whenIdle: runWhenIdle,
    setSeam: (seam, band) => engine?.setPlaylistSeam(seam, band),
    currentSettings: () => settingsStore.settings,
    previewSettings: (next) => engine?.applySettings(qualityStore.engineSettings(next)),
    reducedMotion: () => reducedMotion.value,
    now: () => performance.now(),
    update: applyListeningUpdate,
    markPlayed: (id) => {
      if (!benching) void playlistStore.markPlayed(id)
    },
    random: Math.random,
  })
  return listener
}

function applyListeningUpdate(update: ListeningUpdate): void {
  const { announce, clock, ...fields } = update
  Object.assign(listening, fields)
  if (clock !== undefined) setListeningClock(clock)
  if (announce === true) listening.announced++
}

let listeningTextAt = -Infinity

/**
 * The listening clock comes every frame: the playhead moves every frame, the rest is written only
 * when what it shows changes, time and bpm at most 12 times a second (milestone 11 Phase 1c).
 */
function setListeningClock(clock: ListeningUpdate['clock']): void {
  if (clock === undefined || clock === null) {
    listening.clock = null
    listening.progress = 0
    return
  }
  const { progress, ...rest } = clock
  listening.progress = progress
  const before = listening.clock
  const now = performance.now()
  const textDue = before === null || hudTextDue(now, listeningTextAt, clock.playing)
  if (textDue) listeningTextAt = now
  const shown = {
    ...rest,
    elapsedSec: textDue ? Math.floor(rest.elapsedSec) : (before?.elapsedSec ?? 0),
    bpm: textDue ? Math.round(rest.bpm) : (before?.bpm ?? 0),
  }
  if (before === null || !sameFields(before, shown)) listening.clock = shown
}

/** Starts the playlist a Play button asked for (Playlists tab, Welcome tile, a song row). */
async function startRequested(): Promise<void> {
  const request = listening.request
  if (request === null) return
  listening.request = null
  const playback = session ?? attachSession()
  if (!playlistStore.loaded) await playlistStore.refresh()
  if (!library.loaded) await library.refresh()
  const playlist = playlistStore.byId.get(request.playlistId)
  if (playlist === undefined || unmounted) return
  if (route.name !== 'player') await router.push({ name: 'player' })
  pickerOpen.value = false
  listening.tempoPercent = 100
  listening.muted = false
  await listenerFor(playback).start(playlist, request.start)
}

/** Leaves listening (Esc, Leave): the last song comes back as Full song, parked at its bar. */
async function leaveListening(): Promise<void> {
  const last = listener?.leave() ?? null
  if (last === null) return
  await openSong(last.songId, null)
  session?.transport.seekToBar(last.bar)
}

function listeningTempo(direction: -1 | 0 | 1): void {
  const range = tempoSliderRange(settingsStore.settings.practice.tempoStep)
  const next =
    direction === 0
      ? 100
      : Math.min(range.max, Math.max(range.min, listening.tempoPercent + direction * range.step))
  listening.tempoPercent = next
  listener?.setTempo(next)
}

function toggleListeningMute(): void {
  listening.muted = !listening.muted
  session?.setMuted(listening.muted)
}

const HUD_MODES = ['show', 'minimal', 'hidden'] as const
function cycleListeningHud(): void {
  const now = HUD_MODES.indexOf(settingsStore.settings.appearance.listeningHud)
  settingsStore.set('appearance.listeningHud', HUD_MODES[(now + 1) % HUD_MODES.length] ?? 'show')
}

/** Shift+← / → while listening. */
const LISTENING_SEEK_SEC = 5
const listeningBarAt = (fraction: number) => listener?.barAt(fraction) ?? 1

/** Listening keys (milestone 9.5): its own commands, then the player's few that still apply. */
const LISTENING_ACTIONS: Readonly<Partial<Record<CommandId, () => void>>> = {
  nextSong: () => void listener?.next(),
  previousSong: () => void listener?.previous(),
  seekBack: () => void listener?.seekBy(-LISTENING_SEEK_SEC),
  seekForward: () => void listener?.seekBy(LISTENING_SEEK_SEC),
  toggleMute: toggleListeningMute,
  cycleListeningHud,
  leaveListening: () => void leaveListening(),
  playPause: togglePlay,
  togglePlayfield: () => (ui.sidebarOpen = !ui.sidebarOpen),
  openSettings: () => openSettings(),
  tempoDown: () => listeningTempo(-1),
  tempoUp: () => listeningTempo(1),
  tempoReset: () => listeningTempo(0),
}

function onListeningKey(event: KeyboardEvent): void {
  const command =
    commandForEvent(settingsStore.bindings, 'listening', event) ??
    commandForEvent(settingsStore.bindings, 'player', event)
  // Esc closes the open panel first.
  if (command === 'leaveListening' && ui.sidebarOpen) {
    event.preventDefault()
    ui.sidebarOpen = false
    return
  }
  const action = command === null ? undefined : LISTENING_ACTIONS[command]
  if (action === undefined) return
  event.preventDefault()
  action()
}

function showError(message: string): void {
  error.value = message
  if (message !== '') toasts.show(message, 'error')
}

function togglePlay(): void {
  // Pressed right after a step: what plays is the bookmark stepped to.
  if (bookmarkSteps.waiting()) {
    // Inside the press: browsers start audio only from a gesture.
    void session?.unlock()
    bookmarkSteps.whenLoaded(togglePlay)
    return
  }
  // Pressed right after a nudge: the loop shown applies first.
  if (loopNudge.pending.value !== null && session !== null) {
    if (session.transport.state === 'playing') {
      // The take ends first: it was played on the loop before.
      session.transport.pause()
      loopNudge.settle()
      return
    }
    void session.unlock()
    withShownLoop(togglePlay)
    return
  }
  if (!samplesReady.value) {
    // A playlist starts its first song itself once the samples are ready.
    if (listening.active) return
    waitingToPlay.value = !waitingToPlay.value
    // Inside the press: browsers start audio only from a gesture.
    if (waitingToPlay.value) void session?.unlock()
    return
  }
  void session?.togglePlay()
}

function cancelWaitToPlay(): void {
  waitingToPlay.value = false
}

function setLoop(range: LoopRange | null): void {
  loopNudge.cancel()
  practice.setLoop(range)
  if (range !== null) loopDraft.value = range
}

/**
 * What the loop icon turns on: the song's last loop, else the loaded bookmark's range, else the
 * playhead's bar and the next three.
 */
function loopToTurnOn(): LoopRange {
  const songId = practice.songId
  // Listening back: the bars it was last on, all of them at first.
  if (listeningBack.value) return clampRange(loopDraft.value)
  const remembered = songId === null ? undefined : songMemory.forSong(songId).loop
  const saved = practice.saved.loop
  if (remembered !== undefined) return clampRange(remembered)
  if (saved !== null) return clampRange(saved)
  const start = Math.max(firstBar.value, Math.min(hudCount.value.bar, lastBar.value))
  return { startBar: start, endBar: Math.min(lastBar.value, start + 3) }
}

/** Bars chosen in Playback options with the loop off: what the loop icon turns on next. */
function chooseLoopRange(range: LoopRange): void {
  loopDraft.value = range
  if (practice.songId !== null && !practice.isApart) {
    songMemory.remember(practice.songId, { loop: range })
  }
}

/** Inside this song's bars (a remembered range from before a meter override, say). */
function clampRange(range: LoopRange): LoopRange {
  const startBar = Math.min(lastBar.value, Math.max(firstBar.value, range.startBar))
  return { startBar, endBar: Math.min(lastBar.value, Math.max(startBar, range.endBar)) }
}

function toggleLoop(): void {
  const pending = loopNudge.pending.value
  if (pending !== null) {
    // Nudges still waiting show the loop as on, so the button turns it off; their range becomes
    // the one the button turns on next.
    chooseLoopRange(pending)
    setLoop(null)
    return
  }
  setLoop(loop.value === null ? loopToTurnOn() : null)
}

/** Loop nudges (decision 92): shown at once, applied (loop on, one jump) when they pause. */
const loopNudge = useLoopNudge({
  base: () => loop.value ?? loopDraft.value,
  firstBar: () => firstBar.value,
  lastBar: () => lastBar.value,
  apply: (range) => {
    if (!sameRange(loop.value, range)) setLoop(range)
  },
})
/** The loop as shown: nudges still waiting, else the loop in effect. */
const shownLoop = computed(() => loopNudge.pending.value ?? loop.value)

// Whatever else sets the loop (a bookmark loaded or its saved bars edited) wins over a nudge.
watch(
  () => practice.loopJump,
  () => loopNudge.cancel(),
  { flush: 'sync' },
)

/**
 * Runs `action` on the loop shown: a nudge still waiting applies first (issue #76). The action
 * comes a tick later, once the loop is set and its jump is made: what's played is recorded on the
 * new loop from its start, and a move isn't undone by the jump.
 */
function withShownLoop(action: () => void): void {
  if (loopNudge.pending.value === null) {
    action()
    return
  }
  loopNudge.settle()
  void nextTick(action)
}

/** "Back to bookmark": nothing to do while the setup matches the last loaded entry. */
function backToBookmark(): void {
  // A nudge still waiting is a change too: it mustn't land after going back.
  loopNudge.cancel()
  if (practice.changed.length > 0) practice.backToLoaded()
}

function backToStart(): void {
  session?.transport.stop()
  // The take ended on the loop before; stopped, the new one's start is where it waits.
  loopNudge.settle()
}

/**
 * To a bar the player points at, then `then`. On the loop shown, so right after a nudge a bar
 * outside the nudged loop lands on that loop's start (brief decision 8).
 */
function seekBar(bar: number, then: () => void = () => {}): void {
  withShownLoop(() => {
    session?.transport.seekToBar(bar)
    then()
  })
}

/** ← and →: a bar from where the playhead is now, not from the start a nudge jumps to. */
function stepBar(step: -1 | 1): void {
  const bar = session?.transport.barFrom(step)
  if (bar !== undefined) withShownLoop(() => session?.transport.seekToBar(bar))
}

/** The loop jump (practice.loopJump) the transport has carried out. */
let appliedJump = -1

/**
 * Applies the practice setup (decisions 68–69) to the transport and the audio. A committed loop
 * change also moves the playhead to the loop start (decision 8): this is the one place that
 * happens, after the new loop is set.
 */
function applyPractice(): void {
  if (session === null) return
  // Listening: no loop, pre-roll or bookmark; tempo is the session's own (9.5 C2).
  if (listening.active) {
    applyAudio()
    return
  }
  const { transport } = session
  const current = practice.current
  const preRoll = transport.preRoll
  if (preRoll.beats !== current.preRollBeats || preRoll.mode !== current.preRollMode) {
    transport.setPreRoll({ beats: current.preRollBeats, mode: current.preRollMode })
  }
  if (transport.tempoPercent !== current.tempoPercent) {
    transport.setTempoPercent(current.tempoPercent)
  }
  if (session.song !== null && !sameRange(transport.loop, current.loop)) {
    try {
      transport.setLoop(current.loop)
      error.value = ''
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e))
    }
  }
  if (session.song !== null && appliedJump !== practice.loopJump) {
    appliedJump = practice.loopJump
    transport.seekToLoopStart()
  }
  syncEngineLoop()
  applyAudio()
}

/**
 * The loop on the highway (milestone 9.2) follows the transport's loop and pre-roll, set in the
 * same tick as them, so the frame that shows the jump to the loop start shows the loop too.
 */
function syncEngineLoop(): void {
  const song = session?.song ?? null
  const transport = session?.transport
  if (song === null || transport === undefined) {
    engine?.setLoop(null)
    return
  }
  engine?.setLoop(
    loopWindowFor(transport.loop, transport.preRoll.beats, song.barMap, song.tempoMap),
  )
}

/** Volumes and the metronome are global; hand modes come from the practice setup. */
function applyAudio(): void {
  const { handAudio, metronomeMode } = listening.active
    ? { handAudio: { right: 'on', left: 'on' } as const, metronomeMode: 'off' as const }
    : practice.current
  session?.setAudioSettings(
    toAudioSettings(
      {
        ...settingsStore.settings.audio,
        rightAudio: handAudio.right,
        leftAudio: handAudio.left,
        metronomeMode,
      },
      // A playlist plays both hands, and so does what was played: silencing one is for practice.
      listening.active || listeningBack.value ? 'none' : playingAlong.silent,
    ),
  )
}

/** The mode M and the metronome icon turn on: the last one that wasn't off. */
const lastMetronomeMode = ref<Exclude<MetronomeMode, 'off'>>('always')
const metronomeMode = computed(() => practice.current.metronomeMode)
watch(metronomeMode, (mode) => {
  if (mode !== 'off') lastMetronomeMode.value = mode
})

/** Off ↔ the last mode; temporary with a bookmark loaded, the setting with Full song (decision 61). */
function toggleMetronome(): void {
  practice.setMetronomeMode(metronomeMode.value === 'off' ? lastMetronomeMode.value : 'off')
}

/** "Save as bookmark" (icon, B, loop popover): one click, no dialog (decision 69). */
const saveNow = useSaveBookmark()
const saveAsBookmark = () =>
  bookmarkSteps.whenLoaded(() => {
    // What's saved is the loop shown, a nudge still waiting included.
    loopNudge.settle()
    void saveNow()
  })

/** Asks for a HUD frame: while not playing it only follows changes (milestone 11). */
function wakeHud(): void {
  if (hudFrame === 0 && !unmounted) hudFrame = requestAnimationFrame(updateHud)
}

function updateHud(): void {
  hudFrame = 0
  // Playing, or a look easing in: the next frame too. The benchmark measures paused frames.
  const easing = listening.active && listener?.easingLook === true
  if (session?.transport.state === 'playing' || easing || benching) wakeHud()
  if (onHudFrame === null) {
    stepHud()
    return
  }
  const started = performance.now()
  stepHud()
  // With what Vue renders because of it, right after this callback.
  void nextTick(() => onHudFrame?.(performance.now() - started))
}

/** This view's renders, for ?stats=1 (pianomeisterPlayerRenders). */
let playerRenders = 0
onUpdated(() => playerRenders++)

function stepHud(): void {
  if (session !== null && listening.active) {
    listener?.frame()
    hudState.value = session.transport.state
    return
  }
  const prepared = loaded.value
  if (session === null || prepared === null) return
  const { transport } = session
  const seconds = transport.position
  const tick = prepared.tempoMap.secondsToTick(seconds)
  const songBpm = prepared.tempoMap.bpmAt(Math.max(0, tick))
  // Decision 60: never bar 0 or negative bars during a count-in, but the bar it leads into.
  const count = transport.activePreRoll
  const at = prepared.barMap.counterAt(count === null ? tick : count.targetTick)
  const beats = prepared.barMap.beatsPerBar(Math.max(at.bar, prepared.barMap.firstBar))
  // Refs skip writes of the same value; the records are compared field by field.
  hudState.value = transport.state
  playheadTick.value = Math.max(0, tick)
  const shownCount = {
    bar: Math.max(at.bar, prepared.barMap.firstBar),
    beat: count === null ? at.beat : 1,
    beats,
    preRoll: count !== null,
    dotBeat: count === null ? at.beat : preRollBeat(count, seconds),
    dotBeats: count === null ? beats : count.beats,
  }
  if (!sameFields(hudCount.value, shownCount)) hudCount.value = shownCount
  const now = performance.now()
  if (!hudTextDue(now, hudTextAt, transport.state === 'playing')) return
  hudTextAt = now
  const text = {
    time: formatTime(seconds),
    songBpm,
    currentBpm: (songBpm * transport.tempoPercent) / 100,
  }
  if (!sameFields(hudText.value, text)) hudText.value = text
}

function toggleSidebar(): void {
  if (onWelcome.value) {
    ui.sidebarOpen = true
    void router.push({ name: 'player' })
    return
  }
  ui.sidebarOpen = !ui.sidebarOpen
}

/** The bar the playhead is in now, for remembering where playback stopped. */
function currentBar(): number | null {
  const song = loaded.value
  if (song === null || session === null) return null
  const tick = song.tempoMap.secondsToTick(Math.max(0, session.transport.position))
  return song.barMap.tickToPosition(tick).bar
}

function rememberBar(): void {
  // A benchmark's places aren't the player's, nor are a playlist's or a time through's.
  if (benching || listening.active || listeningBack.value) return
  const bar = currentBar()
  if (bar !== null) void library.setStoppedBar(bar)
}

// Playing as the page is left or hidden: there is no pause to note the bar at.
const noteBarWhilePlaying = () => {
  if (session?.transport.state === 'playing') rememberBar()
}
const noteBarWhenHidden = () => {
  if (document.hidden) noteBarWhilePlaying()
}
onMounted(() => {
  window.addEventListener('pagehide', noteBarWhilePlaying)
  document.addEventListener('visibilitychange', noteBarWhenHidden)
})
onBeforeUnmount(() => {
  window.removeEventListener('pagehide', noteBarWhilePlaying)
  document.removeEventListener('visibilitychange', noteBarWhenHidden)
})

function goHome(): void {
  void router.push({ name: 'welcome' })
}

function openStats(): void {
  void router.push({ name: 'stats' })
}

/** The practice analysis of the song loaded (milestone 18), where it has one. */
const hasAnalysis = useHasAnalysis(() => practice.songId, { whenIdle: true })
function openAnalysis(): void {
  const songId = practice.songId
  if (songId !== null) void router.push({ name: 'analysis', params: { songId } })
}

/** Welcome is shown over the player (m7-7 decision 12): the scene, paused, is its backdrop. */
const onWelcome = computed(() => route.name === 'welcome')
/** The loop editor too (brief decision 106), but playback keeps running under it. */
const onEditor = computed(() => route.name === 'editor')
/** The benchmark's page (milestone 11): over the playing scene, alone on the screen. */
const onBench = computed(() => route.name === 'bench')
/** A still backdrop: no render loop behind Welcome or the editor (weak tablets; m7-7 round 2). */
const frozen = computed(() => onWelcome.value || onEditor.value)
/**
 * Under a full page (Settings, the song picker, the shortcuts sheet) the scene is still too,
 * but the playfield panel stays mounted, so focus can return to what opened the page.
 */
const underPage = computed(() => ui.openPages.size > 0)
const sceneStill = computed(() => frozen.value || underPage.value)
watch(sceneStill, (still) => engine?.setFrozen(still))

/**
 * The protected zone (design rule 1) while the playfield is showing for practice; none under
 * Home, the editor, the benchmark or a full page, and none while listening (the exception).
 */
function zoneNow() {
  if (sceneStill.value || onBench.value || listening.active) return null
  return ruledZone()
}

/** The engine's zone as the rule has it: a phone held sideways keeps its top band out (decision 139). */
function ruledZone() {
  const zone = engine?.protectedZone() ?? null
  return zone !== null && phoneLandscape.value ? zoneBelow(zone, PHONE_LANDSCAPE_TOP_BAND) : zone
}
watch(onWelcome, (welcome) => {
  if (!welcome) return
  if (session?.transport.state === 'playing') session.transport.pause()
  withShownLoop(rememberBar)
})

/** The overview strip (brief decision 105): open state kept across reloads, hidden on overlays. */
/**
 * Below this many px between the columns the strip isn't shown (the chevron and V open the
 * loop editor instead); it comes back by itself when there's room again. Never on a phone
 * (milestone 13): sideways, even 930 px wide, it would reach down into the protected zone.
 */
const STRIP_MIN_ROOM = 360
const stripFits = computed(
  () => !form.value.startsWith('phone') && stripBox.value.room >= STRIP_MIN_ROOM,
)
const stripShown = computed(
  () =>
    ui.overviewOpen &&
    stripFits.value &&
    loaded.value !== null &&
    !onBench.value &&
    !onWelcome.value &&
    !onEditor.value,
)
const overviewHint = computed(() => {
  const editorKey = shortcutLabel('openLoopEditor')
  if (!stripFits.value) {
    return `Not enough room for the overview here · open the loop editor${editorKey === '' ? '' : ` (${editorKey})`}`
  }
  const key = shortcutLabel('toggleOverview')
  return `${ui.overviewOpen ? 'Close' : 'Open'} overview${key === '' ? '' : ` (${key})`}`
})
const stripBookmarks = computed(() =>
  entry.value === null || listeningBack.value ? [] : bookmarks.forSong(entry.value.songId),
)
const playingBookmarkId = computed(() =>
  practice.now?.kind === 'bookmark' ? practice.now.bookmark.id : null,
)
const playing = computed(() => hudState.value === 'playing')
const tick = computed(() => playheadTick.value)

/** The chevron and V: the strip, or — without room for it — the loop editor. */
function toggleOverview(): void {
  if (!stripFits.value) {
    if (!listeningBack.value) openLoopEditor()
  } else ui.overviewOpen = !ui.overviewOpen
}

function openLoopEditor(): void {
  void router.push({ name: onEditor.value ? 'player' : 'editor' })
}

/** A bookmark of the loaded song, from the strip's lane or the editor: a normal load. */
function loadBookmark(id: string): void {
  const songId = entry.value?.songId
  if (songId !== undefined) void openSong(songId, id)
}

watch(
  () => listening.request,
  (request) => {
    if (request !== null && engine !== null) void startRequested()
  },
)

const saveSelection = useSaveSelection(loadBookmark)

/** Next / Previous bookmark (decision 89): the same load, after a Stop. */
const bookmarkSteps = useBookmarkSteps({
  stop: () => {
    // The step replaces the loop: a nudge still waiting is dropped.
    loopNudge.cancel()
    if (session?.transport.state === 'playing') session.transport.stop()
  },
  open: (bookmark) =>
    listening.active || calibration.running || benching || bookmark.songId !== practice.songId
      ? Promise.resolve(false)
      : openSong(bookmark.songId, bookmark.id),
})

provide(overviewHostKey, {
  song: loaded,
  songId: computed(() => entry.value?.songId ?? null),
  title,
  tick,
  playing,
  loop: shownLoop,
  seekBar: (bar) => seekBar(bar),
  setLoop,
  playFrom: (bar) =>
    seekBar(bar, () => {
      if (!playing.value) togglePlay()
    }),
  pause: () => {
    if (playing.value) togglePlay()
  },
  loadBookmark,
  saveSelection,
  backToPlayer: () => void router.push({ name: 'player' }),
})

/**
 * Where the strip goes (decision 60, m8 agreed 19): under the timeline, between the HUD
 * columns as they are, about 24 px from each. The left column is measured at its counter and
 * "bar N of M" (the title and composer truncate at the strip instead); the right column whole.
 */
const STRIP_GAP = 24
const stage = useTemplateRef<HTMLElement>('stage')
const counterBlock = useTemplateRef<InstanceType<typeof BarBeatCounter>>('counterBlock')
const barOf = useTemplateRef<HTMLElement>('barOf')
const leftColumn = useTemplateRef<HTMLElement>('leftColumn')
const rightColumn = useTemplateRef<HTMLElement>('rightColumn')
const stripBox = ref({ left: 0, right: 0, titleRoom: 0, room: 0 })
let stripObserver: ResizeObserver | null = null

function measureStrip(): void {
  const stageEl = stage.value
  const left = leftColumn.value
  const right = rightColumn.value
  if (stageEl === null || left === null || right === null) return
  const counterEl = counterBlock.value?.$el as HTMLElement | undefined
  const widest = Math.max(counterEl?.offsetWidth ?? 0, barOf.value?.offsetWidth ?? 0)
  const next = {
    left: left.offsetLeft + widest + STRIP_GAP,
    right: stageEl.clientWidth - right.offsetLeft + STRIP_GAP,
    // The title, composer and now-playing line stop just short of the strip.
    titleRoom: widest + STRIP_GAP - 12,
    room: 0,
  }
  next.room = stageEl.clientWidth - next.left - next.right
  const box = stripBox.value
  if (
    next.left !== box.left ||
    next.right !== box.right ||
    next.titleRoom !== box.titleRoom ||
    next.room !== box.room
  ) {
    stripBox.value = next
  }
}

/** Measured whenever the HUD is shown, strip open or not: it decides whether the strip fits. */
function watchStripRoom(still: boolean): void {
  stripObserver?.disconnect()
  stripObserver = null
  if (still) return
  measureStrip()
  stripObserver = new ResizeObserver(measureStrip)
  for (const el of [
    stage.value,
    rightColumn.value,
    barOf.value,
    counterBlock.value?.$el as HTMLElement | undefined,
  ]) {
    if (el instanceof HTMLElement) stripObserver.observe(el)
  }
}
watch(frozen, watchStripRoom, { flush: 'post' })

provide(playerActionsKey, {
  resume: () => void router.push({ name: 'player' }),
  play: async (songId, bookmarkId) => {
    practice.requestFreshLoad()
    await openSong(songId, bookmarkId)
    await router.push({ name: 'player' })
  },
  choose: openPicker,
  openPlayfield: () => {
    ui.sidebarOpen = true
    void router.push({ name: 'player' })
  },
  openSettings: (tab) => {
    if (tab !== undefined) ui.settingsTabRequest = tab
    openSettings()
  },
})

function openPicker(): void {
  pickerLoaded.value = true
  pickerOpen.value = true
}

function openSettings(): void {
  settingsLoaded.value = true
  settingsOpen.value = true
}

function openLibrary(): void {
  void router.push({ name: 'library' })
}

function onPicked(songId: string, bookmarkId: string | null): void {
  pickerOpen.value = false
  void openSong(songId, bookmarkId)
  // Chosen from Welcome ("Choose another..."): straight to the player.
  if (onWelcome.value) void router.push({ name: 'player' })
}

/** A command's key as written in hints ("B"), or "" without one (decision 87). */
const shortcutLabel = (id: CommandId) => settingsStore.shortcutLabel(id)

/**
 * Tempo keys (decision 89): the tempo step up or down, inside the tempo slider's range, or back
 * to 100%. Through the practice store, so with a bookmark loaded they're temporary changes.
 */
function stepTempo(direction: -1 | 1): void {
  const range = tempoSliderRange(settingsStore.settings.practice.tempoStep)
  const next = tempoPercent.value + direction * range.step
  tempoPercent.value = Math.min(range.max, Math.max(range.min, next))
}

/** The last pre-roll beats above 0, for the pre-roll icon (kept for this visit). */
const chosenPreRoll = ref<number | null>(null)
watch(
  () => practice.current.preRollBeats,
  (beats) => {
    if (beats > 0) chosenPreRoll.value = beats
  },
  { immediate: true },
)

/** The song's practice tempo (else the Default practice tempo setting) ↔ 100%. */
function toggleTempo(): void {
  if (tempoPercent.value !== 100) {
    tempoPercent.value = 100
    return
  }
  const songId = listeningBack.value ? null : practice.songId
  const remembered = songId === null ? undefined : songMemory.forSong(songId).tempo
  tempoPercent.value = remembered ?? settingsStore.settings.practice.defaultTempo
}

/** Count-in on (the last beats, else one bar's worth) ↔ off. */
function togglePreRoll(): void {
  if (practice.current.preRollBeats > 0) {
    practice.setPreRollBeats(0)
    return
  }
  const bar = Math.max(firstBar.value, hudCount.value.bar)
  const oneBar = loaded.value?.barMap.beatsPerBar(bar) ?? 4
  practice.setPreRollBeats(chosenPreRoll.value ?? oneBar)
}

const preRollBeats = computed(() => practice.current.preRollBeats)

/** The phone's practice tools (milestone 13): the right column's states, as its toggles show. */
const toolsState = computed<ToolsState>(() => {
  const range = shownLoop.value
  const beats = preRollBeats.value
  const metronome = metronomeMode.value
  return {
    overviewOpen: stripShown.value,
    listeningBack: listeningBack.value,
    loopOn: range !== null,
    loopValue:
      range === null
        ? 'off'
        : range.startBar === range.endBar
          ? `bar ${range.startBar}`
          : `bars ${range.startBar}–${range.endBar}`,
    tempoPercent: tempoPercent.value,
    preRollOn: beats > 0,
    preRollValue: beats > 0 ? `${beats} ${beats === 1 ? 'beat' : 'beats'}` : 'off',
    metronomeOn: metronome !== 'off',
    metronomeValue: metronome === 'off' ? 'off' : metronome === 'preRoll' ? 'pre-roll' : 'on',
    canSave: entry.value !== null && !listeningBack.value,
    playbackOpen: playbackOpen.value,
  }
})

/** Playback options from the tools drawer: the drawer gives way to the panel over the player. */
function openPlaybackFromTools(): void {
  toolsDrawerOpen.value = false
  playbackOpen.value = true
}

/** The phone's app drawer (decision 3): the desktop app menu's places, plus Bookmarks and Playlists. */
function goFromDrawer(item: AppDrawerItem): void {
  switch (item) {
    case 'home':
      goHome()
      return
    case 'picker':
      openPicker()
      return
    case 'library':
      openLibrary()
      return
    case 'bookmarks':
      void router.push({ name: 'bookmarks' })
      return
    case 'playlists':
      void router.push({ name: 'playlists' })
      return
    case 'stats':
      openStats()
      return
    case 'analysis':
      openAnalysis()
      return
    case 'playfield':
      toggleSidebar()
      return
    case 'settings':
      openSettings()
      return
    case 'profile':
      // One profile: nothing to switch to, so its place in Settings.
      if (profiles.profiles.length > 1) profileOpen.value = true
      else {
        ui.settingsTabRequest = 'profiles'
        openSettings()
      }
  }
}

/** What each player command does; its keys come from the shortcuts (decisions 80, 88). */
const PLAYER_ACTIONS: Readonly<Partial<Record<CommandId, () => void>>> = {
  playPause: togglePlay,
  previousBar: () => stepBar(-1),
  nextBar: () => stepBar(1),
  stop: backToStart,
  saveBookmark: saveAsBookmark,
  toggleMetronome,
  openPicker,
  openLibrary,
  togglePlayfield: toggleSidebar,
  toggleOverview,
  openLoopEditor,
  openSettings,
  previousBookmark: () => bookmarkSteps.step(-1),
  nextBookmark: () => bookmarkSteps.step(1),
  tempoDown: () => stepTempo(-1),
  tempoUp: () => stepTempo(1),
  tempoReset: () => (tempoPercent.value = 100),
  toggleLoop,
  togglePlaybackOptions: () => (playbackOpen.value = !playbackOpen.value),
  loopStartEarlier: () => loopNudge.nudge('start', -1),
  loopStartLater: () => loopNudge.nudge('start', 1),
  loopEndEarlier: () => loopNudge.nudge('end', -1),
  loopEndLater: () => loopNudge.nudge('end', 1),
  revertBookmark: backToBookmark,
}

/** Shortcuts (decision 60); ignored while typing, and while a dialog has the keyboard. */
function onKeyDown(event: KeyboardEvent): void {
  if (session === null || event.defaultPrevented || isTypingTarget(event.target)) return
  // Calibrating: the player's keys rest, and Esc cancels.
  if (calibration.running) {
    if (event.key === 'Escape') {
      event.preventDefault()
      endCalibration(null)
    }
    return
  }
  // Behind Welcome the player's keys rest; Welcome has its own (Enter resumes).
  if (onWelcome.value || onBench.value) return
  if (keyCapture.value || pickerOpen.value || settingsOpen.value || ui.shortcutsOpen) return
  if (listening.active) {
    onListeningKey(event)
    return
  }
  // The Esc rule: an open tooltip or menu takes Esc first.
  if (waitingToPlay.value && event.key === 'Escape' && !layers.anyOpen()) {
    event.preventDefault()
    cancelWaitToPlay()
    return
  }
  if (listeningBack.value && event.key === 'Escape') {
    escapeListenBack(event)
    return
  }
  const command = commandForEvent(settingsStore.bindings, 'player', event)
  // In the loop editor playback keeps its keys; the playfield panel and the strip aren't there.
  if (onEditor.value && (command === 'togglePlayfield' || command === 'toggleOverview')) return
  if (command === null || PLAYER_ACTIONS[command] === undefined) return
  event.preventDefault()
  runCommand(command)
}

const BOOKMARK_STEPS = new Set<CommandId>(['previousBookmark', 'nextBookmark'])

/** Anything but another step acts on the bookmark stepped to, not the one before it. */
function runCommand(command: CommandId): void {
  const action = PLAYER_ACTIONS[command]
  if (action === undefined) return
  if (listeningBack.value && OF_THE_SONG.has(command)) return
  if (BOOKMARK_STEPS.has(command)) action()
  else bookmarkSteps.whenLoaded(action)
}

/** Commands that show something else: from the song picker, it closes first. */
const FROM_PICKER: Readonly<Partial<Record<CommandId, () => void>>> = {
  openLibrary,
  openLoopEditor,
  openSettings,
  togglePlayfield: () => (ui.sidebarOpen = true),
  togglePlaybackOptions: () => (playbackOpen.value = true),
  toggleOverview: () => {
    if (stripFits.value) ui.overviewOpen = true
    else if (!listeningBack.value) openLoopEditor()
  },
  goHome,
  openStats,
  showShortcuts: () => (ui.shortcutsOpen = true),
}

/**
 * A key the open song picker had no use for (decision 86): the player's commands act on what's
 * loaded, as on the player. Over Welcome they rest, as they do there.
 */
async function onPickerKey(event: KeyboardEvent): Promise<void> {
  if (session === null || calibration.running) return
  const { bindings } = settingsStore
  const player = onWelcome.value ? null : commandForEvent(bindings, 'player', event)
  const playing = listening.active ? commandForEvent(bindings, 'listening', event) : null
  const command = playing ?? player ?? commandForEvent(bindings, 'app', event)
  if (command === null) return
  if (onEditor.value && (command === 'togglePlayfield' || command === 'toggleOverview')) return
  const show = FROM_PICKER[command]
  event.preventDefault()
  // It's open already.
  if (command === 'openPicker') return
  if (listeningBack.value && OF_THE_SONG.has(command)) return
  if (show === undefined) {
    if (listening.active) LISTENING_ACTIONS[command]?.()
    else runCommand(command)
    return
  }
  pickerOpen.value = false
  await nextTick()
  show()
}

/** The key the player took: its release mustn't press the focused button (Firefox). */
let takenKey: string | null = null

/**
 * On the player a bound key does its command whatever has focus (brief decision 80): it's taken
 * here, before a focused slider, tab or section header sees it. Menus and dialogs, the loop
 * editor, text fields and Esc keep theirs, and get them first as everywhere else.
 */
function onKeyFirst(event: KeyboardEvent): void {
  takenKey = null
  if (event.key === 'Escape' || onEditor.value || keepsOwnKeys(event.target)) return
  // The picker hands on what it doesn't use (onPickerKey).
  if (pickerOpen.value) return
  onKeyDown(event)
  if (!event.defaultPrevented) return
  event.stopPropagation()
  takenKey = event.code
}

function onKeyUp(event: KeyboardEvent): void {
  if (event.code === takenKey) event.preventDefault()
}

usePlayfieldMouse(canvas)

const onGesture = () => void session?.unlock()

// ── Calibration (milestone 17) ───────────────────────────────────────────────────────────────
let calibrationRun: CalibrationRun | null = null
/** What it put away, to bring back. */
let beforeCalibration: { path: string; sidebar: boolean; playback: boolean } | null = null

/** The MIDI tab asked for one: its notes take the song's place on the highway. */
async function startCalibration(): Promise<void> {
  const playback = session
  if (playback === null || engine === null || calibration.running || benching) return
  calibration.begin()
  beforeCalibration = {
    path: route.fullPath,
    sidebar: ui.sidebarOpen,
    playback: playbackOpen.value,
  }
  cancelWaitToPlay()
  playback.transport.pause()
  settingsOpen.value = false
  ui.sidebarOpen = false
  playbackOpen.value = false
  appDrawerOpen.value = false
  toolsDrawerOpen.value = false
  // Settings may be open over Home or the loop editor, which cover the highway.
  if (route.name !== 'player' && route.name !== 'listen') {
    await router.replace({ name: 'player', query: route.query })
  }
  await playback.unlock()
  if (!calibration.running || engine === null) return
  // Without hand cages: there is one key to look at.
  const notes = engineSongFor(PlaybackSession.prepare(calibrationSong()))
  engine.setSong({ ...notes, handCages: { left: [], right: [] } })
  engine.setLoop(null)
  calibrationRun = new CalibrationRun(playback, {
    landed: (count) => (calibration.landed = count),
    done: endCalibration,
  })
  engine.setPlaying(true)
}

/** The song and the panels are back, then Settings where it was asked for, with the result. */
function endCalibration(found: CalibrationResult | null): void {
  if (!calibration.running) return
  calibrationRun?.stop()
  calibrationRun = null
  calibration.end(found)
  const before = beforeCalibration
  beforeCalibration = null
  if (unmounted) return
  engine?.setPlaying(false)
  if (listening.active && shownTimeline !== null) {
    engine?.setSong(engineSongOf(shownTimeline.timeline))
    planCages()
  } else if (loaded.value !== null) {
    showOnHighway(loaded.value)
    syncEngineLoop()
  }
  ui.sidebarOpen = before?.sidebar ?? false
  playbackOpen.value = before?.playback ?? false
  if (before !== null && before.path !== route.fullPath) void router.replace(before.path)
  ui.settingsSectionRequest = 'midiTiming'
  ui.settingsTabRequest = 'midi'
}

watch(() => calibration.requests, startCalibration)
watch(
  () => midi.connected,
  (connected) => {
    if (!connected) endCalibration(null)
  },
)
/** A hidden tab's timers and frames stop: what it would measure is worth nothing. */
const onHidden = () => {
  if (document.hidden) endCalibration(null)
}
onMounted(() => document.addEventListener('visibilitychange', onHidden))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onHidden))

// ── Benchmark and perf overlay (milestone 11) ────────────────────────────────────────────────
/** A benchmark has the player: nothing it does is remembered. */
let benching = false
/** `?stats=1`'s timing record (milestone 11 Phase 4): each frame drawn while playing. */
let timingFrames: { readonly visual: number; readonly seconds: number; readonly swaps: number }[] =
  []
let timingOn = false
/** Where the player was, to go back to. */
let benchBar: number | null = null
/** Called with the HUD's own time per frame, while someone measures it. */
let onHudFrame: ((ms: number) => void) | null = null

function beginBench(): void {
  if (benching || session === null) return
  if (listening.active) listener?.leave()
  rememberBar()
  benchBar = currentBar()
  benching = true
  wakeHud()
  statsStore.trackingSuspended = true
  const { transport } = session
  transport.stop()
  transport.setLoop(null)
  transport.setPreRoll({ beats: 0, mode: 'muted' })
  transport.setTempoPercent(100)
  session.setMuted(true)
  engine?.setReducedMotion(false)
}

/** Everything back as it was, but the song (the caller opens it again). */
function releaseBench(): void {
  if (!benching) return
  if (listening.active) listener?.leave()
  session?.transport.stop()
  session?.transport.setLoop(null)
  session?.setMuted(false)
  engine?.seedEffects(null)
  engine?.setReducedMotion(reducedMotion.value)
  engine?.setFrozen(sceneStill.value)
  settingsStore.endBench()
  statsStore.trackingSuspended = false
  benching = false
}

const benchHost: BenchHost = {
  // The full piano: frame times free of the second pass, and comparable with earlier runs.
  ready: samplesFull,
  engine: () => engine,
  session: () => session,
  begin: beginBench,
  end: async () => {
    if (!benching) return
    releaseBench()
    if (unmounted) return
    await openSong()
    if (benchBar !== null) session?.transport.seekToBar(benchBar)
  },
  show: (song) => {
    loaded.value = song
    showOnHighway(song)
  },
  setLoop: (range) => {
    session?.transport.setLoop(range)
    syncEngineLoop()
  },
  openSong: (songId) => library.openSong(songId),
  entry: (songId) => library.entries.find((e) => e.songId === songId),
  entries: async () => {
    if (!library.loaded) await library.refresh()
    return library.entries
  },
  listen: async (playlist, fromEndSec) => {
    if (session === null) return
    listening.tempoPercent = 100
    const controller = listenerFor(session)
    await controller.start(playlist, 0)
    session.setMuted(true)
    const first = library.entries.find((e) => e.songId === playlist.entries[0]?.songId)
    await controller.seekBy((first?.facts.durationSeconds ?? 0) - fromEndSec)
  },
  leaveListening: () => {
    if (!listening.active) return
    listener?.leave()
    session?.setMuted(benching)
  },
  setHudListener: (listen) => (onHudFrame = listen),
  probe: () => autoQuality.probeNow(),
  quality: () => ({
    probed: qualityStore.probed,
    current: qualityStore.current,
    changes: qualityStore.changes,
  }),
  setAudible: (audible) => {
    if (benching) session?.setMuted(!audible)
  },
}
provide(benchHostKey, benchHost)

const perfOpen = ref(route.query.perf === '1')
/** Ctrl+Alt+P; not a command: it isn't for players. */
function onPerfKey(event: KeyboardEvent): void {
  if (!event.ctrlKey || !event.altKey || event.code !== 'KeyP') return
  event.preventDefault()
  perfOpen.value = !perfOpen.value
}

/** For the render readout: what the engine renders at and how long a frame takes. */
function renderStatus(): RenderStatus | null {
  const info = engine?.renderInfo() ?? null
  return info === null ? null : { info, frameMs: engine?.stats().averageFrameMs ?? 0 }
}

watch(() => [practice.current, practice.loopJump], applyPractice)
watch(() => playingAlong.silent, applyAudio)
watch(
  () => midi.connected,
  (connected) => {
    if (connected) engine?.enableInput()
  },
)
/** A playlist, a time through, and a player without a keyboard, keep the song's: there is nothing else to show. */
const keyEffectsFrom = computed(() =>
  midi.supported && midi.picked !== null && !listening.active && !listeningBack.value
    ? settingsStore.settings.midi.keyEffects
    : 'song',
)
watch(keyEffectsFrom, (source) => engine?.setKeyEffectsFrom(source))
watch(
  () => settingsStore.settings.midi.echo,
  (on) => {
    session?.echo.setOn(on)
    // Turning it on is a click: the browser lets sound start now, so the first note is heard.
    if (on) void session?.unlock()
  },
)
watch(reducedMotion, (reduced) => engine?.setReducedMotion(reduced))
// What the HUD shows besides the transport's own changes (attachSession).
watch(() => [loaded.value, listening.active, settingsStore.settings], wakeHud)
watch(
  () => settingsStore.settings,
  (settings, previous) => {
    engine?.applySettings(autoQuality.engineSettings())
    if (settings.audio !== previous.audio) applyAudio()
  },
)
watch(
  () => settingsStore.noteColourSets,
  (sets) => engine?.setColourSets(sets),
)
// "Change shortcuts…" from the cheat sheet on another page: open the settings once here.
watch(
  () => ui.settingsTabRequest,
  (tab) => {
    if (tab !== null) openSettings()
  },
  { immediate: true },
)
// Switching profiles stops playback and opens that profile's last song or bookmark (decision 66).
watch(
  () => profiles.switches,
  () => {
    session?.transport.stop()
    practice.unload()
    void openSong().then(() => toasts.show(`Switched to ${profiles.active.name}`))
  },
)

onMounted(() => {
  engine = new Engine()
  engine.setColourSets(settingsStore.noteColourSets)
  engine.applySettings(autoQuality.engineSettings())
  engine.setGuides(route.query.guides === '1')
  engine.setReducedMotion(reducedMotion.value)
  // Debug-only (like ?guides=1): pins the animation clock so visual shots are repeatable.
  const animTime = Number(route.query.animTime)
  if (route.query.animTime !== undefined && Number.isFinite(animTime)) {
    engine.setFixedAnimationTime(animTime)
  }
  // Before the route's # too, where it stays from page to page.
  if (sampleOptions().countStarts) {
    // Debug-only (like ?guides=1): lets a test harness read frame timings for perf reports.
    const stats = () => engine?.stats()
    const renderInfo = () => engine?.renderInfo()
    const labels = () => engine?.labelSnapshot()
    Object.assign(window, {
      // Listening (milestone 9.5): start a playlist, and read the timeline swaps for the report.
      pianomeisterCages: () => engine?.handCageInfo() ?? null,
      pianomeisterCageBars: () => loaded.value?.handCages ?? null,
      pianomeisterListening: {
        play: (playlistId: string, start = 0) => listening.requestPlay(playlistId, start),
        swapMs: () => [...(listener?.swapMs ?? [])],
        lateSeams: () => listener?.lateSeams ?? 0,
        state: () => listener?.debugState() ?? null,
        position: () => session?.transport.position ?? 0,
        seek: (seconds: number) => session?.transport.seekToSeconds(seconds),
      },
      pianomeisterEngineStats: stats,
      /** The scene is drawn as it will stay: no frame is coming and no program is compiling. */
      pianomeisterAtRest: () => engine?.atRest ?? false,
      // The piano's loading (milestone 14): its stage, and notes started (none twice).
      pianomeisterSamples: {
        stage: () => session?.output.stage ?? null,
        starts: () => session?.output.starts ?? null,
      },
      // MIDI input (milestone 17): the hands left silent, and the optional effects drawn so far.
      pianomeisterInput: {
        connected: () => midi.connected,
        silent: () => session?.audioSettings.silent ?? null,
        marks: () => engine?.inputMarks() ?? null,
        shown: () => engine?.inputShown() ?? null,
      },
      /** What is on the highway: each note, when it starts (song seconds) and its hand. */
      pianomeisterNotes: () => {
        const song = loaded.value
        if (song === null) return []
        const startSec = (tick: number) => song.tempoMap.tickToSeconds(tick)
        return song.notes.map((n) => ({
          midi: n.midi,
          startSec: startSec(n.startTick),
          hand: n.hand,
        }))
      },
      // How often this view rendered: the HUD keeps it to its changes (milestone 11 Phase 1c).
      pianomeisterPlayerRenders: () => playerRenders,
      pianomeisterRenderInfo: renderInfo,
      pianomeisterRedraw: () => engine?.invalidate(),
      pianomeisterParticles: () => engine?.particleStats(),
      pianomeisterLabels: labels,
      pianomeisterNoteColors: () => engine?.noteColorHexes() ?? null,
      // Design rule 1 (milestone 11 Phase 1d): the zone on screen, whatever is showing.
      pianomeisterZone: ruledZone,
      // Timing under load (milestone 11 Phase 4): each drawn frame's song position against the
      // visual clock, a busy main thread, and a loop.
      pianomeisterTiming: {
        record: (on: boolean) => {
          timingOn = on
          if (on) timingFrames = []
        },
        frames: () => timingFrames,
        stall: (ms: number) => {
          const until = performance.now() + ms
          while (performance.now() < until) {
            // Spinning is the point.
          }
        },
        /** A loop with no pre-roll, so a pass starts at the loop start; null turns it off. */
        loop: (range: LoopRange | null) => {
          practice.setPreRollBeats(0)
          practice.setLoop(range)
        },
        /** The loop's start and end, song seconds. */
        loopSec: () => {
          const song = loaded.value
          const range = loop.value
          if (song === null || range === null) return null
          const { tempoMap, barMap } = song
          return {
            start: tempoMap.tickToSeconds(barMap.barStartTick(range.startBar)),
            end: tempoMap.tickToSeconds(barMap.barEndTick(range.endBar)),
          }
        },
        /** Song seconds in the shown timeline now (a playlist's too). */
        position: () => session?.transport.position ?? 0,
      },
      // Auto (milestone 11 Phase 3b): a probe result without probing, a forced step down, and
      // where Auto stands.
      pianomeisterQuality: {
        probed: (level: QualityLevel) =>
          qualityStore.saveRecord({
            version: 1,
            gpu: qualityStore.gpu ?? '',
            level,
            at: new Date().toISOString(),
            rule: 'test seam',
            measured: [],
          }),
        stepDown: () => autoQuality.nudgeDown(),
        status: () => ({ ...qualityStore.status, changes: qualityStore.changes }),
      },
    })
  }
  if (route.query.capture === '1') {
    // Test-only (like ?stats=1): fixed-step, repeatable frames for the range contact sheets.
    Object.assign(window, {
      pianomeisterCapture: {
        start: (seed?: number) => engine?.startCapture(seed),
        /** The song position `seconds` after the start of `bar`. */
        tickAt: (bar: number, seconds: number) => {
          const song = loaded.value
          if (song === null) return 0
          const from = song.tempoMap.tickToSeconds(song.barMap.barStartTick(bar))
          return song.tempoMap.secondsToTick(from + seconds)
        },
        step: (tick: number, dt: number, playing = true) => engine?.captureStep(tick, dt, playing),
        /** Only the notes in view (true) or the whole song (milestone 11). */
        cull: (on: boolean, broken: 'near' | 'far' | null = null) => engine?.setCulling(on, broken),
        drawn: () => engine?.drawnNotes(),
        /** The song shown built again at once: against a build ahead (milestone 11 Phase 4). */
        rebuild: async () => {
          engine?.rebuildSong()
          // As showTimeline does after its setSong: the timeline's rolling cages again.
          await planTimelineCages()
        },
        info: () => engine?.renderInfo(),
        /** One of the two optional effects on a key held down (milestone 17's sheets). */
        mark: (midi: number, verdict: 'right' | 'wrong') => engine?.markInputKey(midi, verdict),
        /** The tick `seconds` into the loaded timeline (a playlist's too). */
        tickAtSeconds: (seconds: number) => session?.song?.tempoMap.secondsToTick(seconds) ?? 0,
        particles: () => engine?.particleStats(),
        /** A loop with its pre-roll (the loop sheets, milestone 9.2); null turns it off. */
        loop: (range: LoopRange | null, preRollBeats = 0) => {
          practice.setPreRollBeats(preRollBeats)
          practice.setLoop(range)
        },
      },
    })
  }
  engine.setTimeSource(() => {
    if (session === null) return 0
    // One clock reading for both: the audio clock can tick between two reads.
    const visual = session.visualTime()
    if (calibrationRun !== null) return calibrationRun.tickAt(visual)
    const tick = session.audibleTick(visual)
    if (timingOn && session.transport.state === 'playing') {
      timingFrames.push({
        visual,
        seconds: session.song?.tempoMap.tickToSeconds(tick) ?? 0,
        swaps: listener?.swapMs.length ?? 0,
      })
    }
    return tick
  })
  if (canvas.value !== null) {
    engine.mount(canvas.value)
    autoQuality.attachEngine(engine)
    engine.setFrozen(sceneStill.value)
    engine.setKeyFit(keyFit.value)
    protectedZone.setSource(zoneNow)
    resizeObserver = new ResizeObserver(() => engine?.resize())
    resizeObserver.observe(canvas.value)
  }
  window.addEventListener('keydown', onKeyFirst, true)
  window.addEventListener('keydown', onPerfKey, true)
  window.addEventListener('keyup', onKeyUp, true)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('pointerdown', onGesture)
  wakeHud()
  // Ask for the picker and settings chunks before the session starts ~230 sample downloads:
  // requests queue per host, and behind the samples the first O or Settings click would wait
  // for seconds on a slow connection (or a busy dev server). Imports are cached, so the click
  // later finds them ready.
  void loadPicker()
  void loadSettingsWindow()
  watchStripRoom(frozen.value)
  void loadOverviewStrip()
  void loadLoopEditor()
  if (listening.request !== null) void startRequested()
  else if (route.name === 'listen') void openListenBack()
  else void openSong()
})

onBeforeUnmount(() => {
  unmounted = true
  endCalibration(null)
  protectedZone.setSource(null)
  if (benching) {
    releaseBench()
    // The benchmark's song isn't the player's: the bar is already remembered.
    loaded.value = null
  }
  if (listening.active) listener?.leave()
  if (session !== null && listeningBack.value) {
    endListenBack(session)
    loaded.value = null
  }
  // The library shows the scene's last frame behind its glass.
  sceneSnapshot.value = engine?.captureFrame() ?? sceneSnapshot.value
  window.removeEventListener('keydown', onPerfKey, true)
  window.removeEventListener('keydown', onKeyFirst, true)
  window.removeEventListener('keyup', onKeyUp, true)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('pointerdown', onGesture)
  cancelAnimationFrame(hudFrame)
  resizeObserver?.disconnect()
  stripObserver?.disconnect()
  stopProgress?.()
  engine?.dispose()
  if (session?.transport.state === 'playing') session.transport.pause()
  else rememberBar()
  stopBarWatch?.()
  stopInput?.()
  if (session !== null) session.onTick = null
  engine = null
  session = null
})
</script>

<template>
  <main
    class="player"
    :class="{
      'with-sidebar': ui.sidebarOpen && !frozen && !onBench,
      welcome: onWelcome,
      editor: onEditor,
      overview: stripShown,
      calibrating: calibration.running,
      'phone-landscape': phoneLandscape,
      'phone-portrait': phonePortrait,
      'panels-over': overPanels,
    }"
    :style="{ '--title-room': `${stripBox.titleRoom}px` }"
  >
    <div ref="stage" class="stage" :class="{ idle: controlsHidden }">
      <canvas ref="canvas" class="canvas" data-testid="stage" />
      <div v-if="onWelcome" class="welcome-dim" aria-hidden="true" />
      <template v-if="calibration.running">
        <div class="side left calibration">
          <CalibrationHud :landed="calibration.landed" :band="phoneLandscape" />
        </div>
        <div class="side right calibration">
          <IconButton
            icon="close"
            label="Cancel calibration"
            data-testid="calibration-cancel"
            @click="endCalibration(null)"
          />
        </div>
      </template>

      <ListeningHud
        v-if="listening.active"
        :idle="controlsHidden"
        :reduced-motion="reducedMotion"
        :sidebar-open="ui.sidebarOpen"
        :bar-at="listeningBarAt"
        @seek-bar="listener?.seekToBar($event)"
        @leave="leaveListening"
        @next="listener?.next()"
        @previous="listener?.previous()"
        @toggle-play="togglePlay"
        @toggle-mute="toggleListeningMute"
        @play-again="listener?.playAgain()"
        @open-playlists="router.push({ name: 'playlists' })"
        @toggle-playfield="ui.sidebarOpen = !ui.sidebarOpen"
        @open-settings="openSettings"
        @set-shuffle="listener?.setShuffle($event)"
        @set-repeat="listener?.setRepeat($event)"
      />
      <template v-else>
        <!-- Decision 60: the timeline runs along the top edge and never hides. -->
        <PlayerTimeline
          class="timeline-strip"
          :playhead="playhead"
          :loop="loopRegion"
          :ticks="barTicks"
          :bar="hudCount.bar"
          :first-bar="firstBar"
          :last-bar="lastBar"
          :bar-at="barAt"
          @seek-bar="seekBar"
        />
        <button
          v-if="stripFits || !listeningBack"
          type="button"
          class="overview-toggle"
          :class="{ open: stripShown }"
          :aria-label="overviewHint"
          :title="overviewHint"
          :aria-expanded="stripShown"
          :data-room="stripFits ? 'yes' : 'no'"
          data-testid="overview-toggle"
          @click="toggleOverview"
        >
          <AppIcon :name="stripShown ? 'chevronUp' : 'chevronDown'" :size="16" />
        </button>

        <!-- Brief decision 105: the overview strip, under the timeline between the columns. -->
        <OverviewStrip
          v-if="stripShown && loaded"
          class="overview-strip"
          :style="{ left: `${stripBox.left}px`, right: `${stripBox.right}px` }"
          :song="loaded"
          :title="title"
          :bookmarks="stripBookmarks"
          :can-save="!listeningBack"
          :playing-id="playingBookmarkId"
          :loop="shownLoop"
          :playhead="playhead"
          :playing="playing"
          :controls-hidden="controlsHidden"
          :save-key="shortcutLabel('saveBookmark')"
          :editor-key="shortcutLabel('openLoopEditor')"
          :close-key="shortcutLabel('toggleOverview')"
          @seek-bar="seekBar"
          @set-loop="setLoop"
          @load-bookmark="loadBookmark"
          @save-selection="saveSelection"
          @open-editor="openLoopEditor"
          @close="ui.overviewOpen = false"
          @pointerenter="overStrip = true"
          @pointerleave="overStrip = false"
        />

        <!-- Left: what you're playing and where you are, then the app menu. -->
        <div ref="leftColumn" class="side left" data-testid="hud-left">
          <section class="hud-text song" aria-label="Song">
            <h1 class="title" :title="title" data-testid="hud-title">
              {{ title }}
            </h1>
            <!-- Listening back (milestone 20): what plays, and the way back to it. -->
            <div v-if="listeningBack" class="listen-back" data-testid="listen-back">
              <p class="composer" :title="listenBackLine" data-testid="listen-back-line">
                {{ listenBackLine }}
              </p>
              <button
                type="button"
                class="back"
                aria-label="Back to the analysis"
                data-testid="listen-back-back"
                @click="leaveListenBack"
              >
                <AppIcon name="chevronLeft" :size="18" />Back<span class="key" aria-hidden="true"
                  >Esc</span
                >
              </button>
            </div>
            <p v-if="composerShown" class="composer" :title="composer" data-testid="hud-composer">
              {{ composer }}
            </p>
            <p
              v-if="entry && nowPlaying"
              class="composer entry"
              :class="{ custom: nowPlaying.kind === 'custom' }"
              :title="
                nowPlaying.kind === 'custom'
                  ? `${nowPlaying.label}
${customHint}`
                  : nowPlaying.label
              "
              :data-kind="nowPlaying.kind"
              data-testid="hud-entry"
            >
              <template v-if="nowPlaying.kind !== 'custom'">
                <AppIcon
                  name="bookmark"
                  :size="15"
                  class="entry-icon"
                  data-testid="hud-entry-icon"
                />
                <span
                  :data-testid="nowPlaying.kind === 'bookmark' ? 'hud-bookmark' : 'hud-full-song'"
                  >{{ nowPlaying.label }}</span
                >
              </template>
              <span v-else data-testid="hud-custom">{{ nowPlaying.label }}</span>
            </p>
            <!-- A remembered setting that silences a hand is never invisible (milestone 17). -->
            <p
              v-if="playingAlong.line !== null && !listeningBack"
              class="composer playing-along"
              :title="playingAlong.line"
              data-testid="hud-playing-along"
            >
              <AppIcon name="hand" :size="15" class="entry-icon" />
              <span>{{ playingAlong.line }}</span>
            </p>
            <BarBeatCounter
              ref="counterBlock"
              :bar="hudCount.bar"
              :beat="hudCount.beat"
              :pre-roll="hudCount.preRoll"
              :dot-beat="hudCount.dotBeat"
              :dot-beats="hudCount.dotBeats"
              :bar-digits="barDigits"
              :beat-digits="beatDigits"
            />
            <p ref="barOf" class="sub bar-of">
              bar {{ hudCount.bar }} of
              <span data-testid="hud-bars">{{
                listeningBack && firstBar < barCount ? `${firstBar}–${barCount}` : barCount
              }}</span>
            </p>
            <p class="visually-hidden" data-testid="hud-hands">
              {{ handsLabel }}
            </p>
          </section>

          <!-- A phone held sideways: the column is one round button and a drawer (decision 3). -->
          <HudRoundButton
            v-if="phoneHud"
            icon="list"
            label="Menu"
            :expanded="appDrawerOpen"
            class="drawer-button"
            :class="{
              dim: controlsHidden,
              gone: phonePortrait && toolsDrawerOpen && controlsHidden,
            }"
            data-testid="open-app-drawer"
            @click="appDrawerOpen = !appDrawerOpen"
          />
          <nav
            v-else
            class="app-menu fades"
            :class="{ hidden: controlsHidden }"
            aria-label="App"
            data-testid="app-menu"
            @pointerenter="overMenu = true"
            @pointerleave="overMenu = false"
          >
            <HudMenuButton
              icon="home"
              label="Home"
              :shortcut="shortcutLabel('goHome')"
              :active="onWelcome"
              data-testid="menu-home"
              @click="goHome"
            />
            <HudMenuButton
              icon="song"
              label="Change song"
              :shortcut="shortcutLabel('openPicker')"
              data-testid="open-picker"
              @click="openPicker"
            />
            <HudMenuButton
              v-if="!listeningBack"
              icon="loopEditor"
              label="Loop editor"
              :shortcut="shortcutLabel('openLoopEditor')"
              :active="onEditor"
              data-testid="menu-loop-editor"
              @click="router.push({ name: 'editor' })"
            />
            <HudMenuButton
              icon="library"
              label="Library"
              :shortcut="shortcutLabel('openLibrary')"
              data-testid="menu-library"
              @click="openLibrary"
            />
            <HudMenuButton
              icon="stats"
              label="Stats"
              :shortcut="shortcutLabel('openStats')"
              data-testid="menu-stats"
              @click="openStats"
            />
            <HudMenuButton
              v-if="hasAnalysis && !listeningBack"
              icon="analysis"
              label="Practice analysis"
              shortcut=""
              data-testid="menu-analysis"
              @click="openAnalysis"
            />
            <HudMenuButton
              icon="sliders"
              label="Playfield panel"
              :shortcut="shortcutLabel('togglePlayfield')"
              :active="ui.sidebarOpen"
              data-testid="toggle-sidebar"
              @click="toggleSidebar"
            />
            <HudMenuButton
              icon="settings"
              label="Settings"
              :shortcut="shortcutLabel('openSettings')"
              data-testid="menu-settings"
              @click="openSettings"
            />
            <HudMenuButton
              icon="keyboard"
              label="Keyboard shortcuts"
              :shortcut="shortcutLabel('showShortcuts')"
              data-testid="menu-shortcuts"
              @click="ui.shortcutsOpen = true"
            />
            <ProfileMenu v-if="profiles.profiles.length > 1" v-model:open="profileOpen" />
          </nav>
        </div>

        <!-- Right: tempo and time, then playback. -->
        <div ref="rightColumn" class="side right">
          <section class="hud-text tempo" aria-label="Tempo and time">
            <p class="bpm-line">
              <span class="bpm" data-testid="hud-bpm">{{ hudText.currentBpm.toFixed(0) }}</span>
              <span class="unit">bpm</span>
            </p>
            <p class="sub" data-testid="hud-tempo">
              <span :class="{ accent: tempoChanged }" data-testid="hud-tempo-percent"
                >{{ tempoPercent }}%</span
              >
              of {{ hudText.songBpm.toFixed(0) }} bpm
            </p>
            <p class="time">
              <span data-testid="hud-position">{{ hudText.time }}</span>
              / {{ length }}
            </p>
          </section>

          <section
            class="playback fades"
            :class="{ hidden: controlsHidden }"
            aria-label="Playback"
            data-testid="player-controls"
            @pointerenter="overPlayback = true"
            @pointerleave="overPlayback = false"
          >
            <div class="transport" role="toolbar" aria-label="Transport">
              <IconButton
                icon="stop"
                label="Stop"
                :shortcut="shortcutLabel('stop')"
                data-testid="stop"
                @click="backToStart"
              />
              <IconButton
                icon="prevBar"
                label="Previous bar"
                :shortcut="shortcutLabel('previousBar')"
                @click="stepBar(-1)"
              />
              <IconButton
                :icon="hudState === 'playing' || waitingToPlay ? 'pause' : 'play'"
                :label="playLabel"
                :shortcut="shortcutLabel('playPause')"
                size="lg"
                variant="outline"
                :data-waiting="waitingToPlay ? 'yes' : null"
                data-testid="play-pause"
                @click="togglePlay"
              />
              <IconButton
                icon="nextBar"
                label="Next bar"
                :shortcut="shortcutLabel('nextBar')"
                @click="stepBar(1)"
              />
            </div>
            <!-- Each toggle's text is its status at rest and "Name · status" on hover or focus,
                 in one place (Phase 1e); it is also the button's name. -->
            <div v-if="!phoneHud" class="toggles">
              <HudToggle
                icon="playbackOptions"
                :on="playbackOpen"
                name="Playback options"
                :shortcut="shortcutLabel('togglePlaybackOptions')"
                :aria-expanded="playbackOpen"
                data-testid="open-playback"
                @click="playbackOpen = !playbackOpen"
              />
              <HudToggle
                icon="loop"
                tone="secondary"
                :on="shownLoop !== null"
                name="Loop"
                :value="
                  shownLoop === null
                    ? undefined
                    : shownLoop.startBar === shownLoop.endBar
                      ? `bar ${shownLoop.startBar}`
                      : `bars ${shownLoop.startBar}–${shownLoop.endBar}`
                "
                value-testid="loop-value"
                :shortcut="shortcutLabel('toggleLoop')"
                :aria-pressed="shownLoop !== null"
                data-testid="toggle-loop"
                @click="toggleLoop"
              />
              <HudToggle
                icon="tempo"
                :on="tempoPercent !== 100"
                name="Tempo"
                :value="`${tempoPercent}%`"
                value-testid="tempo-value"
                :aria-pressed="tempoPercent !== 100"
                data-testid="toggle-tempo"
                @click="toggleTempo"
              />
              <HudToggle
                icon="countIn"
                :on="preRollBeats > 0"
                name="Pre-roll"
                :value="`${preRollBeats} ${preRollBeats === 1 ? 'beat' : 'beats'}`"
                value-testid="pre-roll-value"
                :aria-pressed="preRollBeats > 0"
                data-testid="toggle-pre-roll"
                @click="togglePreRoll"
              />
              <HudToggle
                icon="metronome"
                :on="metronomeMode !== 'off'"
                name="Metronome"
                :value="metronomeMode === 'preRoll' ? 'pre-roll' : 'on'"
                :rest="metronomeMode === 'preRoll'"
                value-testid="metronome-value"
                :shortcut="shortcutLabel('toggleMetronome')"
                :aria-pressed="metronomeMode !== 'off'"
                data-testid="toggle-metronome"
                @click="toggleMetronome"
              />
              <HudToggle
                v-if="!listeningBack"
                icon="bookmarkAdd"
                :on="false"
                name="Save as bookmark"
                :shortcut="shortcutLabel('saveBookmark')"
                :disabled="entry === null"
                data-testid="save-bookmark-icon"
                @click="saveAsBookmark"
              />
            </div>
          </section>

          <!-- The tools drawer faded (decision 3): where the transport was, which has faded too
               (round 3, option B: in the top band on the bpm's line, clear of the zone). -->
          <PhoneToolsFaded
            v-if="phoneHud && toolsDrawerOpen && controlsHidden"
            class="faded-slot"
            :state="toolsState"
            @loop="toggleLoop"
            @tempo-step="stepTempo"
            @metronome="toggleMetronome"
          />
          <div v-if="phoneHud" class="tools-anchor">
            <HudRoundButton
              icon="sliders"
              label="Practice tools"
              :expanded="toolsDrawerOpen"
              class="drawer-button"
              :class="{ dim: controlsHidden && !toolsDrawerOpen }"
              data-testid="open-tools-drawer"
              @click="toolsDrawerOpen = !toolsDrawerOpen"
            />
          </div>

          <p class="status">
            <span v-if="waitingToPlay" data-testid="waiting-to-play"
              >Waiting for piano samples ·
            </span>
            <span v-else-if="!samplesReady">Piano samples </span>
            <span
              :class="{ 'visually-hidden': samplesFull }"
              :data-stage="sampleProgress.stage"
              data-testid="sample-status"
              >{{ sampleStatus }}</span
            >
            <span class="visually-hidden" data-testid="transport-state">{{ hudState }}</span>
            <span v-if="error" class="visually-hidden" data-testid="player-error">{{ error }}</span>
          </p>
        </div>
      </template>
    </div>

    <!-- Welcome over the paused scene; the loop editor over the playing one. -->
    <RouterView />
    <PerfOverlay v-if="perfOpen" :quiet="onBench" />

    <Transition name="sidebar">
      <PlayfieldSidebar
        v-if="ui.sidebarOpen && !frozen && !onBench"
        :render-status="renderStatus"
        @close="ui.sidebarOpen = false"
        @open-settings="openSettings"
        @focusin="trackSidebarFocus($event)"
        @focusout="trackSidebarFocus($event)"
      />
    </Transition>
    <!-- On phones and tablets upright, panels open over the player (decision 4): tapping the
         dimmed player beside one closes it. -->
    <div
      v-if="panelOverPlayer && !pickerOpen"
      class="panel-scrim"
      aria-hidden="true"
      data-testid="panel-scrim"
      @click="closePanelOver"
    />
    <!-- Tempo, loop and profile open here, beside the playfield (DockedPanel). -->
    <div id="player-dock" class="dock" />
    <PlaybackPanel
      v-model:open="playbackOpen"
      v-model:tempo-percent="tempoPercent"
      v-model:metronome-on-mode="lastMetronomeMode"
      v-model:full88="ui.full88"
      :key-fit-label="keyFitLabel"
      :current-bpm="hudText.currentBpm"
      :loop="shownLoop"
      :draft="loopDraft"
      :first-bar="firstBar"
      :last-bar="lastBar"
      @update:draft="chooseLoopRange"
      @set="setLoop"
      @clear="setLoop(null)"
      @nudge="loopNudge.nudge"
      @revert="backToBookmark"
    />

    <template v-if="phoneHud && !listening.active">
      <PhoneAppDrawer
        v-model:open="appDrawerOpen"
        :profile-name="profiles.active.name"
        :playfield-open="ui.sidebarOpen"
        :has-analysis="hasAnalysis && !listeningBack"
        @go="goFromDrawer"
      />
      <PhoneToolsDrawer
        v-model:open="toolsCardOpen"
        :state="toolsState"
        @overview="toggleOverview"
        @loop="toggleLoop"
        @tempo-step="stepTempo"
        @pre-roll="togglePreRoll"
        @metronome="toggleMetronome"
        @save="saveAsBookmark"
        @playback-options="openPlaybackFromTools"
      />
      <!-- The profile switcher from "Me · switch" (the desktop menu's item has its own). -->
      <ProfileMenu
        v-if="profiles.profiles.length > 1"
        v-model:open="profileOpen"
        :with-trigger="false"
      />
    </template>

    <SongPicker
      v-if="pickerLoaded"
      v-model:open="pickerOpen"
      :current-song-id="entry?.songId ?? null"
      :current-bookmark-id="practice.bookmarkId"
      @load="onPicked"
      @open-library="openLibrary"
      @player-key="onPickerKey"
    />
    <SettingsWindow
      v-if="settingsLoaded"
      v-model:open="settingsOpen"
      @open-playfield="((settingsOpen = false), (ui.sidebarOpen = true))"
    />
  </main>
</template>

<style scoped>
.player {
  position: fixed;
  inset: 0;
  display: grid;
  /* The playfield, then the playfield panel or a docked panel (never both). */
  grid-template-columns: minmax(0, 1fr) auto auto;
  /* One row exactly the viewport tall: the sidebar scrolls inside it instead of stretching the
     row (and the canvas) to its content height. */
  grid-template-rows: minmax(0, 1fr);
  overflow: hidden;
  background: var(--bg);
}

.dock {
  grid-row: 1;
  grid-column: 3;
  min-height: 0;
}

.dock:empty {
  display: none;
}

.stage {
  position: relative;
  min-width: 0;
  /* Clip, not hidden: the stage never scrolls. The timeline's playhead carrier overhangs its
     right edge by the played share, and on a phone something scrolled the stage sideways by it,
     shifting the whole HUD off the screen (milestone 13, round 2). */
  overflow: clip;
}

.canvas {
  display: block;
  width: 100%;
  height: 100%;
}

/* Welcome's backdrop (m7-7 decision 12, QGWelcomeA): the scene blurred and dimmed, scaled a
   little so the blur shows no soft edges; of the HUD only the app menu stays. */
/* The pages' blur and dim (Phase 1e): 12 px and 80 %, as under AppPage and RoutePage. */
.player.welcome .canvas {
  filter: blur(12px);
  scale: 1.04;
}

.welcome-dim {
  position: absolute;
  inset: 0;
  background: rgb(5 7 15 / 80%);
  pointer-events: none;
}

.player.welcome .timeline-strip,
.player.welcome .overview-toggle,
.player.welcome .song,
.player.welcome .side.right {
  visibility: hidden;
}

/* The loop editor (QGOverviewB): the frozen scene, blurred, under its page; no HUD. */
.player.editor .canvas {
  filter: blur(12px);
  scale: 1.04;
}

.player.editor .stage > :not(.canvas) {
  visibility: hidden;
}

/* Calibrating: its notes and its own words, nothing of the song's. */
.player.calibrating .stage > :not(.canvas, .calibration) {
  visibility: hidden;
}

/* The chevron at the timeline's right end that opens and closes the overview strip. */
.overview-toggle {
  position: absolute;
  top: 2px;
  right: 24px;
  display: grid;
  width: max(24px, var(--target-min));
  height: max(24px, var(--target-min));
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: rgb(200 206 220 / 55%);
  filter: var(--icon-shadow-hud);
  cursor: pointer;
}

.overview-toggle:hover,
.overview-toggle.open {
  color: var(--text-1);
}

.overview-toggle:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

/* (More specific than the strip's own `position: relative`.) */
.stage .overview-strip {
  position: absolute;
  z-index: 1;
  top: 34px;
}

/* With the strip open the columns stay put; the long lines truncate at the strip's edge. */
.player.overview .song .title,
.player.overview .song .composer {
  max-width: var(--title-room);
}

/* Decision 60: no panels, pills or scrims behind the HUD; text shadows keep it readable. */
.timeline-strip {
  position: absolute;
  top: 0;
  right: 56px;
  left: 28px;
}

/* A tablet upright: the overview toggle is a 48 px target, so the strip ends 8 px short of it. */
:root[data-form='tablet-portrait'] .timeline-strip {
  right: calc(24px + var(--target-min) + 8px);
}

.side {
  position: absolute;
  top: 50px;
  display: flex;
  flex-direction: column;
  pointer-events: none;
}

.side > * {
  pointer-events: auto;
}

.left {
  left: 28px;
  max-width: 45%;
}

.right {
  right: 28px;
  align-items: flex-end;
}

.hud-text {
  display: flex;
  flex-direction: column;
  color: var(--text-1);
  text-shadow: var(--text-shadow-hud);
}

.hud-text p {
  margin: 0;
}

.song {
  gap: 2px;
}

.tempo {
  align-items: flex-end;
  gap: 2px;
}

.title,
.composer {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* What's playing (decision 60): a matching bookmark or Full song with the bookmark icon, in the
   secondary colour like the loop region; any other setup in plain dim text. */
.composer.entry,
.composer.playing-along {
  display: flex;
  align-items: center;
}

.composer.entry {
  color: var(--secondary);
}

.composer.entry > span,
.composer.playing-along > span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.composer.entry.custom {
  color: var(--text-4);
}

.entry-icon {
  flex-shrink: 0;
  margin: 0 3px 0 -2px;
  filter: var(--icon-shadow-hud);
}

/* A line of the song's text, as quiet as the bookmark's it stands for; Back is beside it. */
.listen-back {
  display: flex;
  align-items: center;
  gap: 10px;
}

.listen-back .composer {
  color: var(--secondary);
}

.back {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  min-height: max(32px, var(--target-min));
  padding: 0 12px 0 6px;
  border: 1px solid rgb(200 206 220 / 30%);
  border-radius: var(--radius-full);
  background: none;
  color: var(--text-1);
  font: inherit;
  font-size: var(--text-sm);
  text-shadow: inherit;
  cursor: pointer;
}

.back:hover {
  background: var(--field-hover);
}

.back:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.back .key {
  margin-left: 4px;
  color: var(--text-3);
  font-size: var(--text-xs);
}

:root[data-form^='phone'] .back .key {
  display: none;
}

/* Upright the line fills the column: Back is right of the bar counter, under it. */
.player.phone-portrait .listen-back {
  display: block;
}

.player.phone-portrait .back {
  position: absolute;
  top: 42px;
  left: 168px;
}

.title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: var(--weight-medium);
  line-height: 1.25;
}

.composer {
  color: var(--text-3);
  font-size: var(--text-sm);
}

.sub {
  color: var(--text-3);
  font-size: var(--text-sm);
}

.song .sub {
  margin-top: 6px;
}

.bpm-line {
  display: flex;
  align-items: baseline;
  gap: 6px;
  line-height: 1;
}

.bpm {
  font-size: var(--text-hero);
  font-weight: var(--weight-light);
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  text-shadow: var(--text-shadow-hud-number);
}

.unit {
  color: var(--text-4);
  font-size: var(--text-sm);
}

.accent {
  color: var(--primary);
}

.time {
  margin-top: var(--space-3) !important;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.app-menu {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  /* 2 px (4 before milestone 8's Loop editor item): the column clears the keyboard at 720. */
  gap: 2px;
  margin-top: 44px;
}

.playback {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  margin-top: 36px;
}

.transport {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-right: -9px;
  filter: var(--icon-shadow-hud);
}

.transport :deep(.icon-button) {
  background: transparent;
  color: rgb(232 236 246 / 85%);
}

.transport :deep(.icon-button:hover:not(:disabled)) {
  background: transparent;
  color: var(--text-strong);
}

.toggles {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  margin-top: 6px;
}

/* Idle while playing: the menu and the playback block fade (no movement) and stop taking clicks
   until the next activity. */
.fades {
  transition: opacity var(--dur-slow) var(--ease-out);
}

.fades.hidden {
  opacity: 0;
  pointer-events: none;
}

.stage.idle {
  cursor: none;
}

.status {
  min-height: 1em;
  margin: var(--space-2) 0 0;
  color: var(--text-3);
  font-size: var(--text-xs);
  text-shadow: var(--text-shadow-hud);
}
.sidebar-enter-active,
.sidebar-leave-active {
  transition:
    transform var(--dur-slow) var(--ease-out),
    opacity var(--dur-slow) var(--ease-out);
}

.sidebar-enter-from,
.sidebar-leave-to {
  opacity: 0;
  transform: translateX(calc(var(--move) * 40px));
}

/*
 * Milestone 13, phones and tablets upright: panels open over the player, which keeps its size
 * (decision 4). The playfield panel and the docked panels leave the grid for the right edge, over
 * a scrim that dims the player beside them.
 */
.player.panels-over {
  grid-template-columns: minmax(0, 1fr);
}

.player.panels-over > .sidebar,
.player.panels-over > .dock {
  position: absolute;
  z-index: 4;
  top: 0;
  right: 0;
  bottom: 0;
  box-sizing: border-box;
  width: min(calc(400px + var(--safe-right)), 100%);
  padding: var(--safe-top) var(--safe-right) var(--safe-bottom) 0;
  background: var(--bg);
}

.player.panels-over > .dock > :deep(.side-panel) {
  width: 100%;
}

.panel-scrim {
  position: absolute;
  z-index: 3;
  inset: 0;
  background: rgb(5 7 15 / 55%);
}

/*
 * Milestone 13, a phone held sideways (board phone-land-play): today's HUD, scaled into the
 * corners above the protected zone (bar:beat about 40 px, bpm about 38 px), the columns as two
 * round buttons where they start on the desktop.
 */
.player.phone-landscape .timeline-strip {
  top: var(--safe-top);
  right: calc(52px + var(--safe-right));
  left: calc(20px + var(--safe-left));
}

.player.phone-landscape .overview-toggle {
  top: var(--safe-top);
  right: calc(6px + var(--safe-right));
  width: var(--target-min);
  height: var(--target-min);
}

.player.phone-landscape .side {
  top: calc(32px + var(--safe-top));
}

/* Sideways on an iPhone the notch takes one side: the columns keep clear of it. */
/* Only as wide as its words: the composer line stretched its box over the zone's edge, with
   nothing drawn there (round 6, 750–860 px wide). */
.player.phone-landscape .bar-of {
  align-self: flex-start;
}

.player.phone-landscape .left {
  left: calc(20px + var(--safe-left));
}

/* Its words run along the top band, above the zone. */
.player.phone-landscape .left.calibration {
  max-width: none;
}

.player.phone-landscape .right {
  right: calc(20px + var(--safe-right));
}

.player.phone-landscape .song {
  --text-hero: 40px;
}

/* The narrowest phones sideways (under 720 wide): bar:beat at 32 px, or its corner crosses the
   zone's edge in 4/4 (14 px at 640 wide; round 8). Nothing else moves. */
@media (max-width: 719px) {
  .player.phone-landscape .song {
    --text-hero: 32px;
  }
}

.player.phone-landscape .tempo {
  --text-hero: 38px;
}

.player.phone-landscape .title {
  font-size: var(--text-base);
}

.player.phone-landscape .composer,
.player.phone-landscape .sub {
  font-size: var(--text-xs);
}

.player.phone-landscape .time {
  margin-top: 0 !important;
}

/*
 * Round 3, option B: the transport in the top band on the bpm's line, left of the bpm, clear of
 * the zone's trapezoid (the board's place under the bpm crossed its right edge at 792 × 360); the
 * faded tools take its place while it's faded. The tools button stays under the tempo text.
 */
.player.phone-landscape .right {
  display: grid;
  grid-template-areas:
    'slot tempo'
    '. tools'
    '. status';
  grid-template-columns: auto auto;
  align-items: start;
  justify-items: end;
  column-gap: 16px;
}

.player.phone-landscape .tempo {
  grid-area: tempo;
}

.player.phone-landscape .playback,
.player.phone-landscape .faded-slot {
  grid-area: slot;
  margin-top: 0;
}

/*
 * A 44 px row from y 28, right under the timeline, to y 72: at the default look-ahead the zone's
 * top edge is at y 106 in 3/4 and y 75 in 4/4 at 792 × 360 (round 3, measured).
 */
.player.phone-landscape .playback,
.player.phone-landscape .faded-slot {
  margin-top: -4px;
}

.player.phone-landscape .tools-anchor {
  grid-area: tools;
}

.player.phone-landscape .status {
  grid-area: status;
}

.player.phone-landscape .transport :deep(.icon-button.lg) {
  width: 44px;
  height: 44px;
}

.player.phone-portrait .transport :deep(.icon-button.lg) {
  width: 52px;
  height: 52px;
}

/*
 * Milestone 13, a phone held upright (board phone-port-play): the HUD stacked in a band above the
 * playfield, which starts under it; the transport row with ☰ and the tools button at its ends.
 */
.player.phone-portrait {
  --hud-band: calc(236px + var(--safe-top));
}

.player.phone-portrait .canvas {
  position: absolute;
  top: var(--hud-band);
  left: 0;
  height: calc(100% - var(--hud-band));
}

.player.phone-portrait .timeline-strip {
  top: var(--safe-top);
  right: 52px;
  left: 12px;
}

.player.phone-portrait .overview-toggle {
  top: var(--safe-top);
  right: 4px;
  width: var(--target-min);
  height: var(--target-min);
}

.player.phone-portrait .side {
  top: calc(36px + var(--safe-top));
}

.player.phone-portrait .left {
  left: 12px;
  max-width: calc(100% - 150px);
}

.player.phone-portrait .right {
  right: 12px;
  left: 12px;
}

.player.phone-portrait .song {
  --text-hero: 40px;
}

.player.phone-portrait .tempo {
  --text-hero: 34px;
}

.player.phone-portrait .title {
  font-size: var(--text-base);
}

.player.phone-portrait .composer,
.player.phone-portrait .sub {
  font-size: var(--text-xs);
}

.player.phone-portrait .time {
  margin-top: 0 !important;
}

/* The transport row, 140 px under the columns' top: centred, the round buttons at its ends. */
.player.phone-portrait .playback,
.player.phone-portrait .faded-slot {
  position: absolute;
  top: 140px;
  left: 50%;
  margin: 0;
  translate: -50% 0;
}

.player.phone-portrait .faded-slot {
  top: 144px;
}

.player.phone-portrait .playback :deep(.transport) {
  margin-right: 0;
}

.player.phone-portrait .tools-anchor {
  position: absolute;
  top: 144px;
  right: 0;
}

.player.phone-portrait .drawer-button {
  margin-top: 0;
}

.player.phone-portrait .left .drawer-button {
  position: absolute;
  top: 144px;
  left: 0;
}

/* The faded row is narrower in portrait: no tempo icon, the value tight between − and +. */
.player.phone-portrait .faded-slot :deep(.tempo-icon) {
  display: none;
}

.player.phone-portrait .faded-slot :deep(.percent) {
  min-width: 0;
  margin: 0 -4px;
  white-space: nowrap;
}

/* Panels come up from the bottom over the player (board phone-port-sheet). */
.player.phone-portrait.panels-over > .sidebar,
.player.phone-portrait.panels-over > .dock {
  top: auto;
  left: 0;
  width: 100%;
  padding: 0 var(--safe-right) var(--safe-bottom) var(--safe-left);
  height: min(67%, calc(100% - 64px));
  border-radius: 20px 20px 0 0;
  overflow: hidden;
}

/* The board's grab handle (a mark only: the panel closes with its ×, or a tap above it). */
.player.phone-portrait.panels-over > .sidebar::before,
.player.phone-portrait.panels-over > .dock::before {
  position: absolute;
  z-index: 1;
  top: 8px;
  left: calc(50% - 20px);
  width: 40px;
  height: 4px;
  border-radius: 2px;
  background: rgb(255 255 255 / 22%);
  content: '';
}

.player.phone-portrait > .sidebar-enter-from,
.player.phone-portrait > .sidebar-leave-to {
  transform: translateY(calc(var(--move) * 40px));
}

.drawer-button {
  margin-top: 8px;
}

/* Idle while playing: the buttons dim with the controls (the board's faded ☰) but stay. */
.drawer-button.dim {
  opacity: 0.4;
}

/* Upright, ☰ steps aside while the tools are faded: their row needs its place (round 4); a touch
   brings it back with the rest. */
.drawer-button.gone {
  opacity: 0;
  pointer-events: none;
}

.tools-anchor {
  position: relative;
  align-self: flex-end;
}

/* Home on a phone (board phone-home): of the HUD only ☰, at the top left. */
.player.welcome.phone-landscape .song,
.player.welcome.phone-portrait .song {
  display: none;
}

.player.welcome.phone-landscape .side.left,
.player.welcome.phone-portrait .side.left {
  z-index: 1;
  top: calc(12px + var(--safe-top));
}

.player.welcome .left .drawer-button {
  position: static;
  margin: 0;
}

@media (width < 900px) {
  .timeline-strip {
    right: calc(var(--space-4) + 28px);
    left: var(--space-4);
  }

  .overview-toggle {
    right: 12px;
  }

  .left {
    left: var(--space-4);
  }

  .right {
    right: var(--space-4);
  }
}
</style>
