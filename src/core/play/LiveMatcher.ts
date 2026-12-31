import type { Transport } from '../transport/Transport'
import type { ClockAnchor } from './ClockAnchor'
import type { ExpectedNote } from './ExpectedNote'
import { expectedNotes } from './expectedNotes'
import { MATCHING } from './MATCHING'
import type { PractisedHands } from './PractisedHands'
import type { SongKey } from './SongKey'
import type { TakeAnchor } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'

/** What a press was, for the two optional effects; null says nothing about it. */
export type PressVerdict = 'right' | 'wrong' | null

const UNITS_PER_SEC = 1000 * TAKE_UNITS_PER_MS
/** One song note going by is the same one again when it's this near in time, in ms. */
const SAME_PASSING_MS = 50
/** Anchors older than this are further back than any window. */
const KEPT_SEC = 60

/**
 * Judges presses as they come, for the two optional effects only (milestone 17): nothing else in
 * the app says whether a note was right while the player plays, and takes don't keep it.
 *
 * It matches as the analysis does (milestone 18): the same windows, from the same function, and the
 * other hand's notes set aside. One thing can't be the same: a take is matched once all presses are
 * known, the nearest to each note first, and here a press can't wait to see if a nearer one follows.
 * So of two presses of one note the first is right here, where the analysis takes the nearer.
 */
export class LiveMatcher {
  private anchors: ClockAnchor[] = []
  /** The notes already played, and when they went by, in audio seconds. */
  private taken: { readonly note: number; readonly clock: number }[] = []

  constructor(private readonly transport: Pick<Transport, 'segmentsBetween'>) {}

  /** The clock and the song met anew, as TakeRecorder is told. */
  anchor(anchor: ClockAnchor): void {
    if (anchor.reason === 'start') {
      this.anchors = []
      this.taken = []
    }
    this.anchors.push(anchor)
    while ((this.anchors[1]?.clock ?? Infinity) < anchor.clock - KEPT_SEC) this.anchors.shift()
  }

  /** A key pressed at audio time `clock`, the input offset already taken off. */
  press(
    midi: number,
    clock: number,
    keys: readonly SongKey[],
    practised: PractisedHands,
    windowBeats: number = MATCHING.windowBeats,
  ): PressVerdict {
    const segments = this.transport.segmentsBetween(clock, clock + 1e-6)
    const now = segments[0]
    const countInEnd = now?.preRoll?.endSec
    const countIn = now !== undefined && countInEnd !== undefined && now.songStart < countInEnd
    const near = this.near(midi, clock, keys, practised, windowBeats)
    let best: { readonly note: ExpectedNote; readonly clock: number } | null = null
    let distance = Infinity
    let otherHand = false
    for (const note of near) {
      const at = clock + note.atMs / 1000
      // Before its note is early, after it late: negative is early.
      const offsetMs = -note.atMs
      if (offsetMs < -note.earlyMs || offsetMs > note.lateMs) continue
      if (note.other) otherHand = true
      else if (this.isTaken(note.note, at)) continue
      const away = Math.abs(offsetMs)
      if (away < distance || (away === distance && !note.other)) {
        best = { note, clock: at }
        distance = away
      }
    }
    if (best !== null && !best.note.other) {
      this.taken.push({ note: best.note.note, clock: best.clock })
      return 'right'
    }
    // The other hand's note, a count-in, or no song going: not a wrong key.
    return now === undefined || otherHand || countIn ? null : 'wrong'
  }

  /** The notes of this pitch that go by around `clock`, their times in ms from it. */
  private near(
    midi: number,
    clock: number,
    keys: readonly SongKey[],
    practised: PractisedHands,
    windowBeats: number,
  ): readonly ExpectedNote[] {
    const last = this.anchors[this.anchors.length - 1]
    if (last === undefined) return []
    const own = keys.flatMap((key, note) => (key.midi === midi ? [{ ...key, note }] : []))
    if (own.length === 0) return []
    const slowest = this.anchors.reduce((rate, a) => Math.min(rate, a.rate), last.rate)
    const widestSec = Math.max(
      MATCHING.minWindowMs / 1000,
      (windowBeats * Math.max(...own.map((k) => k.beatSec))) / slowest,
    )
    // Two windows either way: a note's own window ends where the next of its pitch is.
    const reach = 2 * widestSec
    this.forgetBefore(clock - reach)
    // What was, and what comes by itself: the loop's next start.
    const coming = this.transport
      .segmentsBetween(Math.max(clock, last.clock), Math.max(clock, last.clock) + reach)
      .map((s): ClockAnchor => ({
        clock: s.clockStart,
        songSec: s.songStart,
        rate: s.rate,
        reason: 'wrap',
        countInEnd: s.preRoll?.endSec ?? null,
      }))
      .filter((a) => a.songSec < this.songSecAt(last, a.clock) - 1e-6)
    const anchors = [...this.anchors, ...coming].map(({ clock: at, ...anchor }): TakeAnchor => ({
      ...anchor,
      at: (at - clock) * UNITS_PER_SEC,
    }))
    const stretch = { anchors, end: reach * UNITS_PER_SEC }
    return expectedNotes(stretch, own, practised, windowBeats).map((e) => ({
      ...e,
      note: (own[e.note] as (typeof own)[number]).note,
    }))
  }

  private songSecAt(anchor: ClockAnchor, clock: number): number {
    return anchor.songSec + (clock - anchor.clock) * anchor.rate
  }

  private isTaken(note: number, clock: number): boolean {
    return this.taken.some(
      (t) => t.note === note && Math.abs(t.clock - clock) * 1000 < SAME_PASSING_MS,
    )
  }

  private forgetBefore(clock: number): void {
    this.taken = this.taken.filter((t) => t.clock > clock)
    // The last anchor before then still says where the song was.
    let first = 0
    while ((this.anchors[first + 1]?.clock ?? Infinity) <= clock) first++
    this.anchors = this.anchors.slice(first)
  }
}
