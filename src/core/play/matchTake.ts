import type { Hand } from '../hands/Hand'
import { judgedHands } from './judgedHands'
import { matchNotes, type MatchedNotes } from './matchNotes'
import { playsHand } from './playsHand'
import type { Take, TakeAnchor } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'
import { unpackTakeInput } from './unpackTakeInput'

/** A song note as matching needs it, in song seconds at 100% tempo. */
export interface SongKey {
  readonly midi: number
  readonly startSec: number
  readonly hand: Hand
}

/** One time a song note went by in a take: once per loop pass. */
export interface ExpectedNote {
  /** Index into the song's notes. */
  readonly note: number
  /** The loop pass, from 0. A seek stays in its pass. */
  readonly pass: number
  readonly midi: number
  /** ms since the take's start. */
  readonly atMs: number
}

export interface TakeMatch extends MatchedNotes {
  /** Every note of the played hands that went by, which the matches' `expected` index. */
  readonly expected: readonly ExpectedNote[]
}

/**
 * The anchors' times are kept to 0.1 ms: without this, a loop's end rounded up brings in the first
 * note after the loop.
 */
const ROUNDING_SEC = 0.0002

/**
 * What a take's notes were to the song (milestone 17): worked out from the raw take whenever it's
 * needed, so it can be dropped or computed another way later.
 *
 * Song notes are put on the take's clock, once for each time they went by, rather than the player's
 * notes on the song's: a note played just before a loop wraps can then belong to the pass after it,
 * and no note outside the loop, skipped by a seek or in a count-in is ever "missed".
 */
export function matchTake(take: Take, notes: readonly SongKey[]): TakeMatch {
  const expected = expectedNotes(take, notes)
  const played = unpackTakeInput(take.input).notes.map((note) => ({
    midi: note.midi,
    atMs: note.on / TAKE_UNITS_PER_MS - take.inputOffsetMs,
  }))
  return { expected, ...matchNotes(expected, played) }
}

/** The notes of the hands played (both with You play at None) as they went by, in order. */
function expectedNotes(take: Take, notes: readonly SongKey[]): ExpectedNote[] {
  const out: ExpectedNote[] = []
  const hands = judgedHands(take.youPlay)
  let pass = 0
  take.anchors.forEach((anchor, i) => {
    if (anchor.reason === 'wrap') pass++
    const next = take.anchors[i + 1]
    const slack = ROUNDING_SEC * anchor.rate
    const from = anchor.songSec - slack
    const to =
      (next?.reason === 'tempo'
        ? next.songSec
        : songSecAt(anchor, (next?.at ?? take.end) / TAKE_UNITS_PER_MS)) - slack
    notes.forEach((note, index) => {
      if (!playsHand(hands, note.hand)) return
      if (note.startSec < from || note.startSec >= to) return
      if (anchor.countInEnd !== null && note.startSec < anchor.countInEnd) return
      const atMs =
        anchor.at / TAKE_UNITS_PER_MS + ((note.startSec - anchor.songSec) / anchor.rate) * 1000
      out.push({ note: index, pass, midi: note.midi, atMs })
    })
  })
  return out
}

function songSecAt(anchor: TakeAnchor, ms: number): number {
  return anchor.songSec + ((ms - anchor.at / TAKE_UNITS_PER_MS) / 1000) * anchor.rate
}
