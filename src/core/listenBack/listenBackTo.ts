import type { AnalysisSong } from '../analysis/AnalysisSong'
import type { Hand } from '../hands/Hand'
import { PEDAL_DOWN } from '../input/InputPedal'
import { songSecAt } from '../play/songSecAt'
import type { Take } from '../play/Take'
import { TAKE_UNITS_PER_MS, type TakeNote, type TakePedal } from '../play/TakeInput'
import { takeUnits } from '../play/takeUnits'
import { unitSpans } from '../play/unitSpans'
import { unpackTakeInput } from '../play/unpackTakeInput'
import type { Note } from '../song/Note'
import type { PedalInterval } from '../song/PedalInterval'
import type { Song } from '../song/Song'
import type { BarPassage } from '../timing/BarPassage'
import { TempoMap } from '../timing/TempoMap'
import { anchorAt } from './anchorAt'
import type { ListenBack } from './ListenBack'
import { passAnchors } from './passAnchors'
import { pressesOf } from './pressesOf'
import type { TimeThrough } from './TimeThrough'

/** Empty highway before the first press, at least; whole beats, so a count-in leads into them. */
const LEAD_SEC = 1
/** Song seconds: a stretch that ends on a bar line ends in the bar before it. */
const EDGE_SEC = 1e-3

/**
 * One time through of a take as a song of its own (milestone 20): the presses and the pedal as they
 * were recorded, on the song's bars at the tempo played. The bar lines stand where the song was, so
 * playing that was late, early or drifting is seen against them and heard as it was played.
 *
 * Null if the take has no such time through.
 */
export function listenBackTo(
  take: Take,
  source: Pick<Song, 'title' | 'ppq' | 'tempoEvents'>,
  song: AnalysisSong,
  { pass, startBar }: Omit<TimeThrough, 'takeId'>,
  options: { readonly windowBeats: number; readonly keepFrom: number },
): ListenBack | null {
  const { barMap, tempoMap } = song
  const units = takeUnits(take.loop, barMap, tempoMap)
  const unit = units.findIndex((u) => u.startBar === startBar)
  const span = unitSpans(take, units).get(pass * units.length + unit)
  if (unit < 0 || span === undefined) return null
  const anchors = passAnchors(take.anchors, pass)
  /** Where the song was, in its own ticks, at a time of the take (the input offset taken off). */
  const songTick = (at: number) =>
    tempoMap.secondsToTick(songSecAt(anchorAt(anchors, at), at / TAKE_UNITS_PER_MS))

  // Its bars, as far as it got.
  const barAt = (at: number, by: number) => {
    const sec = tempoMap.tickToSeconds(songTick(at)) + by
    return Math.max(barMap.firstBar, barMap.tickToPosition(tempoMap.secondsToTick(sec)).bar)
  }
  const first = barAt(span.from, EDGE_SEC)
  const last = Math.max(first, barAt(span.to - 1, -EDGE_SEC))
  const gridStart = barMap.barStartTick(first)
  const gridEnd = barMap.barEndTick(last)

  const input = unpackTakeInput(take.input)
  const offset = take.inputOffsetMs * TAKE_UNITS_PER_MS
  const presses = pressesOf(take, song.notes, units, { pass, unit, span, anchors }, options)
  if (presses.length === 0) return null
  const ringsTo = gridEnd + (barMap.barEndTick(last) - barMap.barStartTick(last))
  const played = presses.map(({ index, hand }) => {
    const { midi, velocity, on, off } = input.notes[index] as TakeNote
    const start = songTick(on - offset)
    const end = off === null ? ringsTo : Math.min(ringsTo, songTick(off - offset))
    return { midi, velocity, hand, start, end: Math.max(start, end) }
  })

  // The tempo played is this song's own.
  const scale = 100 / take.tempoPercent
  const beat = barMap.ticksPerBeat(first)
  const earliest = Math.min(gridStart, ...played.map((p) => p.start))
  const second = source.ppq / (tempoMap.secondsPerQuarterAt(gridStart) * scale)
  const lead = Math.ceil((gridStart - earliest + LEAD_SEC * second) / beat) * beat
  const moved = (tick: number) => Math.round(tick - gridStart + lead)

  const handed = played
    .map((p, i): { readonly note: Note; readonly hand: Hand } => {
      const startTick = moved(p.start)
      const endTick = Math.max(startTick + 1, moved(p.end))
      const { midi, velocity, hand } = p
      const id = `0:${i}`
      return { note: { id, track: 0, channel: 0, midi, velocity, startTick, endTick }, hand }
    })
    .sort(({ note: a }, { note: b }) => a.startTick - b.startTick || a.midi - b.midi)
  const notes = handed.map(({ note }) => note)
  const durationTicks = Math.max(moved(gridEnd), ...notes.map((n) => n.endTick))
  const passage: BarPassage = {
    startBar: first,
    endBar: last,
    startTick: lead,
    endTick: moved(gridEnd),
  }
  const tempoEvents = source.tempoEvents.map((e) => ({
    tick: moved(e.tick),
    microsPerQuarter: e.microsPerQuarter * scale,
  }))
  const midis = notes.map((n) => n.midi)
  const handOf = new Map(handed.map(({ note, hand }) => [note.id, hand]))
  return {
    song: {
      // All that its hand cages are kept by (songCageKey): other bars or hands give another.
      id: [take.id, pass, startBar, lead, durationTicks].join(':'),
      title: source.title,
      format: 0,
      trackCount: 1,
      ppq: source.ppq,
      notes,
      noteIds: notes.map((n) => n.id),
      channels: [
        {
          channel: 0,
          noteCount: notes.length,
          minPitch: Math.min(...midis),
          maxPitch: Math.max(...midis),
          averagePitch: midis.reduce((sum, m) => sum + m, 0) / midis.length,
        },
      ],
      tempoEvents,
      timeSignatureEvents: barMap
        .meterSegments()
        .map(({ startTick, timeSignature }) => ({ tick: moved(startTick), ...timeSignature })),
      pedalIntervals: pedalled(input.pedals, (at) =>
        at === Infinity
          ? durationTicks
          : Math.min(durationTicks, Math.max(0, moved(songTick(at - offset)))),
      ),
      // A pickup's bar 0 ends where the song's bar 1 starts.
      barOneStartTick: first === 0 ? moved(barMap.barStartTick(1)) : lead,
      passage,
      durationTicks,
      durationSeconds: new TempoMap(source.ppq, tempoEvents).tickToSeconds(durationTicks),
    },
    handOf: (note) => handOf.get(note.id) ?? null,
    bars: { startBar: first, endBar: last },
    at: take.startedAt + Math.max(0, Math.round(span.from)) / TAKE_UNITS_PER_MS,
    tempoPercent: take.tempoPercent,
  }
}

/** Where the pedal was down. Down before the time through, it is down from its start. */
function pedalled(
  pedals: readonly TakePedal[],
  tickAt: (at: number) => number,
): readonly PedalInterval[] {
  const out: PedalInterval[] = []
  let down: number | null = null
  const end = (endTick: number) => {
    if (down !== null && endTick > down) out.push({ channel: 0, startTick: down, endTick })
    down = null
  }
  for (const { value, at } of pedals) {
    if (value >= PEDAL_DOWN) down ??= tickAt(at)
    else end(tickAt(at))
  }
  end(tickAt(Infinity))
  return out
}
