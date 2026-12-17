import { type ExpectedKey, matchNotes, type NoteMatch } from './matchNotes'
import { MATCHING } from './MATCHING'
import { playsHand } from './playsHand'
import { practisedIn } from './practisedIn'
import type { SongKey } from './SongKey'
import { songSecAt } from './songSecAt'
import { startsPass } from './startsPass'
import type { Take } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'
import { unpackTakeInput } from './unpackTakeInput'

/** One time a song note went by in a take: once each time through the loop. */
export interface ExpectedNote extends ExpectedKey {
  /** Index into the song's keys. */
  readonly note: number
  /**
   * The time through, from 0: each loop wrap starts one, and so does going back. Skipping ahead
   * stays in it. So a note goes by at most once in each.
   */
  readonly pass: number
  /** ms since the take's start. */
  readonly atMs: number
  /** Of the hand not being practised. */
  readonly other: boolean
}

export interface TakeMatch {
  /** Every note that went by, of both hands, which the matches' `expected` index. */
  readonly expected: readonly ExpectedNote[]
  /** Presses with their notes, of the hands practised. */
  readonly matches: readonly NoteMatch[]
  /** Notes of the hands practised nobody played. */
  readonly missed: readonly number[]
  /** Presses that fit no note of either hand. */
  readonly extra: readonly number[]
}

/**
 * The anchors' times are kept to 0.1 ms: without this, a loop's end rounded up brings in the first
 * note after the loop.
 */
const ROUNDING_SEC = 0.0002
/** Notes this close together are one key pressed once (a unison of two voices or hands). */
const SAME_MS = 1

/**
 * What a take's notes were to the song (milestones 17 and 18): worked out from the raw take
 * whenever it's needed, so it can be dropped or computed another way later.
 *
 * Song notes are put on the take's clock, once for each time they went by, rather than the player's
 * notes on the song's: a note played just before a loop wraps can then belong to the next time
 * through, and no note outside the loop, skipped by a seek or in a count-in is ever "missed".
 * Both hands are matched, so a press that is the other hand's note isn't an extra one.
 */
export function matchTake(
  take: Take,
  keys: readonly SongKey[],
  windowBeats: number = MATCHING.windowBeats,
): TakeMatch {
  const expected = expectedNotes(take, keys, windowBeats)
  const played = unpackTakeInput(take.input).notes.map((note) => ({
    midi: note.midi,
    atMs: note.on / TAKE_UNITS_PER_MS - take.inputOffsetMs,
  }))
  const { matches, missed, extra } = matchNotes(expected, played)
  const practised = (i: number) => expected[i]?.other === false
  return {
    expected,
    matches: matches.filter((m) => practised(m.expected)),
    missed: missed.filter(practised),
    extra,
  }
}

type PassingNote = Omit<ExpectedNote, 'earlyMs' | 'lateMs'> & { readonly windowMs: number }

/** The notes as they went by, in order, each with its window. */
function expectedNotes(
  take: Take,
  keys: readonly SongKey[],
  windowBeats: number,
): readonly ExpectedNote[] {
  const passing: PassingNote[] = []
  const hands = practisedIn(take)
  let pass = 0
  take.anchors.forEach((anchor, i) => {
    if (startsPass(anchor, take.anchors[i - 1])) pass++
    const next = take.anchors[i + 1]
    const slack = ROUNDING_SEC * anchor.rate
    const from = anchor.songSec - slack
    const to =
      (next?.reason === 'tempo'
        ? next.songSec
        : songSecAt(anchor, (next?.at ?? take.end) / TAKE_UNITS_PER_MS)) - slack
    keys.forEach((key, note) => {
      if (key.startSec < from || key.startSec >= to) return
      if (anchor.countInEnd !== null && key.startSec < anchor.countInEnd) return
      passing.push({
        note,
        pass,
        midi: key.midi,
        atMs:
          anchor.at / TAKE_UNITS_PER_MS + ((key.startSec - anchor.songSec) / anchor.rate) * 1000,
        windowMs: Math.max(
          MATCHING.minWindowMs,
          ((windowBeats * key.beatSec) / anchor.rate) * 1000,
        ),
        other: !playsHand(hands, key.hand),
      })
    })
  })
  return withWindows(passing)
}

/** Windows never reach the next or the last note of the same pitch. */
function withWindows(passing: readonly PassingNote[]): readonly ExpectedNote[] {
  const byPitch = new Map<number, PassingNote[]>()
  for (const note of passing) {
    const same = byPitch.get(note.midi)
    if (same === undefined) byPitch.set(note.midi, [note])
    else same.push(note)
  }
  const out = new Map<PassingNote, ExpectedNote>()
  for (const all of byPitch.values()) {
    all.sort((a, b) => a.atMs - b.atMs || Number(a.other) - Number(b.other))
    const same = all.filter((n, i) => i === 0 || n.atMs - (all[i - 1]?.atMs ?? 0) > SAME_MS)
    same.forEach((note, i) => {
      const { windowMs, ...rest } = note
      const before = note.atMs - (same[i - 1]?.atMs ?? -Infinity)
      const after = (same[i + 1]?.atMs ?? Infinity) - note.atMs
      // Just short of the other note: at its own time a press is that one's.
      const reach = (gap: number) => Math.min(windowMs, gap - SAME_MS)
      out.set(note, { ...rest, earlyMs: reach(before), lateMs: reach(after) })
    })
  }
  return passing.flatMap((note) => out.get(note) ?? [])
}
