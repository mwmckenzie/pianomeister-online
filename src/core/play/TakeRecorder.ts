import type { InputNote } from '../input/InputNote'
import type { ClockAnchor } from './ClockAnchor'
import { packTakeInput } from './packTakeInput'
import type { Take } from './Take'
import { TAKE_UNITS_PER_MS, type TakeNote, type TakePedal } from './TakeInput'

/** What a take is of; the rest is recorded. */
export type TakeSetup = Omit<Take, 'anchors' | 'end' | 'noteCount' | 'input'>

/** A take's clock starts this long before playback did: room for a first note played early. */
const LEAD_SEC = 0.5
const UNITS_PER_SEC = TAKE_UNITS_PER_MS * 1000

interface Stretch {
  readonly setup: TakeSetup
  /** Audio time of the take's zero, of the start of playback, and of its end once it's over. */
  readonly zero: number
  readonly start: number
  end: number | null
  readonly anchors: ClockAnchor[]
  readonly notes: { midi: number; velocity: number; on: number; off: number | null }[]
  readonly pedals: TakePedal[]
  /** Keys down, and their notes. */
  readonly held: Map<number, { off: number | null; on: number }>
  changed: boolean
}

/**
 * Records takes (milestone 17): one for each playback stretch, raw and whole: what can be
 * measured in it is worked out later, by the analysis. Pure: every call
 * carries the audio time. What the player hears is behind the audio clock, so a note can arrive
 * just after a pause or a change of setup and still belong before it: the last stretch stays open
 * for those, and a note goes by its time, not by when it came.
 */
export class TakeRecorder {
  private current: Stretch | null = null
  private previous: Stretch | null = null
  private anchorNow: ClockAnchor | null = null
  private pedalNow = 0

  get recording(): boolean {
    return this.current !== null
  }

  /** The clock and the song met anew: play, a wrap, a seek or a new tempo. Between takes too. */
  anchor(anchor: ClockAnchor): void {
    this.anchorNow = anchor
    const anchors = this.current?.anchors
    if (anchors === undefined) return
    const last = anchors[anchors.length - 1]
    if (last !== undefined && anchor.clock <= last.clock) {
      // At the same moment: the newer one holds, for the same start or wrap.
      anchors[anchors.length - 1] = { ...anchor, clock: last.clock, reason: last.reason }
    } else anchors.push(anchor)
  }

  /** A stretch starts at audio time `clock`, from the last anchor. */
  start(setup: TakeSetup, clock: number): void {
    this.end(clock)
    const anchor = this.anchorNow
    if (anchor === null) return
    const zero = clock - LEAD_SEC
    this.current = {
      setup,
      zero,
      start: clock,
      end: null,
      anchors: [
        {
          ...anchor,
          clock,
          songSec: anchor.songSec + (clock - anchor.clock) * anchor.rate,
          reason: 'start',
        },
      ],
      notes: [],
      pedals: this.pedalNow > 0 ? [{ value: this.pedalNow, at: 0 }] : [],
      held: new Map(),
      changed: false,
    }
  }

  end(clock: number): void {
    if (this.current === null) return
    this.current.end = Math.max(clock, this.current.start)
    this.current.changed = this.current.notes.length > 0
    this.previous = this.current
    this.current = null
  }

  /** `heard`: the audio time the player heard as they pressed the key. */
  noteOn(note: Pick<InputNote, 'midi' | 'velocity'>, heard: number): void {
    const stretch = this.stretchAt(heard)
    if (stretch === null) return
    const added = { midi: note.midi, velocity: note.velocity, on: units(stretch, heard), off: null }
    stretch.notes.push(added)
    stretch.held.set(note.midi, added)
    stretch.changed = true
  }

  noteOff(midi: number, heard: number): void {
    for (const stretch of [this.current, this.previous]) {
      const note = stretch?.held.get(midi)
      if (stretch == null || note === undefined) continue
      stretch.held.delete(midi)
      // Let go after the take's end: held to the end, as far as it knows.
      if (stretch.end !== null && heard > stretch.end) continue
      note.off = Math.max(note.on, units(stretch, heard))
      stretch.changed = true
    }
  }

  pedal(value: number, heard: number): void {
    this.pedalNow = value
    const stretch = this.stretchAt(heard)
    if (stretch === null) return
    stretch.pedals.push({ value, at: units(stretch, heard) })
    stretch.changed = stretch.notes.length > 0
  }

  /** The takes that changed since the last call, up to audio time `clock`; none without a note. */
  flush(clock: number): Take[] {
    return [this.previous, this.current].flatMap((stretch) => {
      if (stretch === null || stretch.notes.length === 0) return []
      // One still going gets longer even when nothing is played.
      if (!stretch.changed && stretch.end !== null) return []
      stretch.changed = false
      return [toTake(stretch, stretch.end ?? clock)]
    })
  }

  /** Something arrived for the last take after it ended (see the class's note). */
  get late(): boolean {
    return this.previous?.changed === true
  }

  /** That take again, alone. */
  flushLate(): Take[] {
    const { previous } = this
    if (previous === null || !previous.changed) return []
    previous.changed = false
    return [toTake(previous, previous.end ?? previous.start)]
  }

  private stretchAt(heard: number): Stretch | null {
    const { current, previous } = this
    const within = (s: Stretch) =>
      heard - s.setup.inputOffsetMs / 1000 >= s.start - LEAD_SEC && heard >= s.zero
    const played = (s: Stretch) => heard - s.setup.inputOffsetMs / 1000
    if (
      previous !== null &&
      played(previous) < (previous.end ?? 0) &&
      (current === null || played(previous) < current.start)
    ) {
      return within(previous) ? previous : null
    }
    return current !== null && within(current) ? current : null
  }
}

function units(stretch: Stretch, clock: number): number {
  return Math.max(0, Math.round((clock - stretch.zero) * UNITS_PER_SEC))
}

function toTake(stretch: Stretch, end: number): Take {
  const notes: TakeNote[] = stretch.notes.map((n) => ({ ...n })).sort((a, b) => a.on - b.on)
  const pedals = [...stretch.pedals].sort((a, b) => a.at - b.at)
  return {
    ...stretch.setup,
    anchors: stretch.anchors.map(({ clock, ...anchor }) => ({
      ...anchor,
      at: units(stretch, clock),
    })),
    end: units(stretch, end),
    noteCount: notes.length,
    input: packTakeInput({ notes, pedals }),
  }
}
