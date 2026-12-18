import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'

import type { EventBus } from '@/core/events/EventBus'
import type { InputEvent } from '@/core/input/InputFilter'
import { isCalibrated } from '@/core/input/isCalibrated'
import type { MidiMessage } from '@/core/input/MidiMessage'
import { type MidiPrefs, NO_MIDI_PREFS, readMidiPrefs } from '@/core/input/MidiPrefs'
import { PEDAL_DOWN } from '@/core/input/InputPedal'
import type { TransportEvents } from '@/core/transport/TransportEvents'
import { type MidiDevice, MidiInput } from '@/io/midi/MidiInput'
import { requestWebMidi, webMidiAllowed, webMidiSupported } from '@/io/midi/webMidi'

import { useSettingsStore } from './settingsStore'
import { useToastStore } from './toastStore'

const STORAGE_KEY = 'pianomeister.midi'
/** How many of the last presses the test panel lists. */
const SHOWN_NOTES = 3

/** A press as the test panel lists it. */
export interface HeardNote {
  readonly id: number
  readonly midi: number
  readonly velocity: number
  readonly channel: number
  /** Left out by the input settings (too soft, another channel). */
  readonly ignored: boolean
}

function readStored(): MidiPrefs {
  try {
    return readMidiPrefs(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return NO_MIDI_PREFS
  }
}

/**
 * The player's MIDI keyboard (milestone 17): the picked device, its connection, and what the MIDI
 * tab shows of it. What's played goes on the playback session's bus as input events, beside the
 * song's notes. Web MIDI is asked for when the player opens the MIDI tab; at start only if they
 * allowed it before, so no prompt ever shows by itself.
 */
export const useMidiStore = defineStore('midi', () => {
  const settings = useSettingsStore()
  const toasts = useToastStore()

  const supported = webMidiSupported()
  const status = ref<'idle' | 'asking' | 'refused' | 'ready'>('idle')
  const prefs = shallowRef<MidiPrefs>(readStored())
  const devices = shallowRef<readonly MidiDevice[]>([])
  const connected = ref(false)
  const held = shallowRef<ReadonlySet<number>>(new Set())
  const pedalDown = ref(false)
  const heard = shallowRef<readonly HeardNote[]>([])
  /** Messages since the device was connected: the tab says when there are none. */
  const messages = ref(0)
  let bus: EventBus<TransportEvents> | null = null
  let heardId = 0
  /** The player is picking: the tab shows the result, so no toast. */
  let picking = false

  const picked = computed(() => prefs.value.picked)
  /** A device just connected for the first time: does it make its own sound? */
  const asksAboutSound = computed(
    () =>
      connected.value && picked.value !== null && !prefs.value.answered.includes(picked.value.key),
  )

  function onEvent(event: InputEvent): void {
    if (event.type === 'pedal') {
      pedalDown.value = event.pedal.value >= PEDAL_DOWN
      bus?.emit('inputPedal', event.pedal)
      return
    }
    const keys = new Set(held.value)
    if (event.type === 'noteOn') keys.add(event.note.midi)
    else keys.delete(event.note.midi)
    held.value = keys
    bus?.emit(event.type === 'noteOn' ? 'inputNoteOn' : 'inputNoteOff', event.note)
  }

  function onMessage(message: MidiMessage, events: readonly InputEvent[]): void {
    messages.value++
    if (message.kind !== 'noteOn') return
    const sent = events.find((e) => e.type === 'noteOn')
    const note: HeardNote = {
      id: ++heardId,
      midi: sent?.type === 'noteOn' ? sent.note.midi : message.midi,
      velocity: message.velocity,
      channel: message.channel,
      ignored: sent === undefined,
    }
    heard.value = [note, ...heard.value].slice(0, SHOWN_NOTES)
  }

  function onChange(): void {
    devices.value = input.devices
    const was = connected.value
    connected.value = input.connected
    if (was === connected.value) return
    messages.value = 0
    heard.value = []
    const name = picked.value?.name
    if (picking || name === undefined) return
    toasts.show(connected.value ? `${name} connected` : `${name} disconnected`)
  }

  const input = new MidiInput({
    requestAccess: requestWebMidi,
    now: () => performance.now(),
    onEvent,
    onMessage,
    onChange,
  })
  input.pick(picked.value?.key ?? null)

  watch(
    () => settings.settings.midi,
    ({ octaveShift, minVelocity, channel }) =>
      input.setSettings({
        octaveShift: Number(octaveShift),
        minVelocity,
        channel: channel === 'all' ? null : Number(channel),
      }),
    { immediate: true },
  )

  function store(next: MidiPrefs): void {
    prefs.value = next
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage full or blocked: it holds for this visit.
    }
  }

  /** Asks for MIDI access: from the MIDI tab, so the browser's prompt has a reason to show. */
  async function start(): Promise<void> {
    if (!supported || input.started) return
    status.value = 'asking'
    try {
      await input.start()
      status.value = 'ready'
    } catch {
      status.value = 'refused'
    }
  }

  /** At start-up: the remembered device again, only where that shows no prompt. */
  async function resume(): Promise<void> {
    if (supported && picked.value !== null && (await webMidiAllowed())) await start()
  }

  function pick(key: string | null): void {
    const device = devices.value.find((d) => d.key === key) ?? null
    store({ ...prefs.value, picked: device })
    picking = true
    input.pick(device?.key ?? null)
    picking = false
  }

  function answerSound(makesItsOwn: boolean): void {
    if (picked.value === null) return
    store({ ...prefs.value, answered: [...prefs.value.answered, picked.value.key] })
    settings.set('midi.echo', !makesItsOwn)
  }

  /** A calibration that worked, of the picked keyboard. */
  function rememberCalibration(found: {
    readonly offsetMs: number
    readonly spreadMs: number
  }): void {
    if (picked.value === null) return
    const { offsetMs, spreadMs } = found
    const calibrated = { key: picked.value.key, offsetMs, spreadMs, at: Date.now() }
    store({ ...prefs.value, calibrated })
  }

  /** What's played goes on this bus from now on. */
  function attach(next: EventBus<TransportEvents>): void {
    bus = next
  }

  return {
    supported,
    status,
    picked,
    devices,
    connected,
    held,
    pedalDown,
    heard,
    messages,
    asksAboutSound,
    start,
    resume,
    pick,
    answerSound,
    /** The picked keyboard's last calibration. */
    calibrated: computed(() =>
      prefs.value.calibrated?.key === picked.value?.key ? prefs.value.calibrated : null,
    ),
    calibratedNow: computed(() => isCalibrated(prefs.value, settings.settings.midi.inputOffset)),
    rememberCalibration,
    attach,
  }
})
