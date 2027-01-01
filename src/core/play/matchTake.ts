import type { ExpectedNote } from './ExpectedNote'
import { expectedNotes } from './expectedNotes'
import { FOLLOWING } from './FOLLOWING'
import { type LinedUp, lineUpPass } from './lineUpPass'
import { matchNotes, type NoteMatch, type TimedKey } from './matchNotes'
import { MATCHING } from './MATCHING'
import { practisedIn } from './practisedIn'
import type { SongKey } from './SongKey'
import type { Take } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'
import { unpackTakeInput } from './unpackTakeInput'

export interface TakeMatch {
  /** Every note that went by, of both hands, which the matches' `expected` index. */
  readonly expected: readonly ExpectedNote[]
  /** Presses with their notes, of the hands practised. Offsets are against the song, always. */
  readonly matches: readonly NoteMatch[]
  /** The same of both hands, the other one's included: whose note each press was. */
  readonly bothHands: readonly NoteMatch[]
  /** Notes of the hands practised nobody played. */
  readonly missed: readonly number[]
  /** Presses that fit no note of either hand. */
  readonly extra: readonly number[]
  /** Every press, ms since the take's start, with the input offset taken off; null: the other hand's. */
  readonly pressedAt: readonly (number | null)[]
  /** Every press, on the same clock. */
  readonly played: readonly TimedKey[]
  /** Of the times through in which the player was followed away from the song's time. */
  readonly followed: ReadonlyMap<number, LinedUp>
}

/**
 * What a take's notes were to the song (milestones 17 and 18): worked out from the raw take
 * whenever it's needed, so it can be dropped or computed another way later.
 *
 * Song notes are put on the take's clock, once for each time they went by, rather than the player's
 * notes on the song's: a note played just before a loop wraps can then belong to the next time
 * through, and no note outside the loop, skipped by a seek or in a count-in is ever "missed".
 * Both hands are matched, so a press that is the other hand's note isn't an extra one.
 *
 * Someone who pulls ahead of the song plays the right notes at the wrong time. So each time through
 * is matched where the song was and, if that finds more, where the player was (lineUpPass).
 */
export function matchTake(
  take: Take,
  keys: readonly SongKey[],
  windowBeats: number = MATCHING.windowBeats,
  /** Off: by the song's own time alone, as a press is judged when it comes (LiveMatcher). */
  follow = true,
): TakeMatch {
  const hands = practisedIn(take)
  const played = unpackTakeInput(take.input).notes.map((note) => ({
    midi: note.midi,
    atMs: note.on / TAKE_UNITS_PER_MS - take.inputOffsetMs,
  }))
  const matchWith = (shifts: ReadonlyMap<number, LinedUp>) => {
    const expected = expectedNotes(
      take,
      keys,
      hands,
      windowBeats,
      (pass, atMs) => shifts.get(pass)?.shiftAt(atMs) ?? 0,
    )
    const found = matchNotes(expected, played)
    const byPass = new Map<number, number>()
    for (const m of found.matches) {
      const { pass, other } = expected[m.expected] as ExpectedNote
      if (!other) byPass.set(pass, (byPass.get(pass) ?? 0) + 1)
    }
    return { expected, found, byPass }
  }

  const fixed = matchWith(new Map())
  let best = fixed
  const followed = new Map<number, LinedUp>()
  for (const [pass, notes] of follow ? ownByPass(fixed.expected) : []) {
    const line = lineUpPass(notes, played)
    if (line === null || line.hits <= (fixed.byPass.get(pass) ?? 0)) continue
    // Not worth following if a wrong order of the notes does as well.
    if (line.hits >= FOLLOWING.overChance * line.chance(-Infinity, Infinity)) {
      followed.set(pass, line)
    }
  }
  while (followed.size > 0) {
    best = matchWith(followed)
    const worse = [...followed.keys()].filter(
      (pass) => (best.byPass.get(pass) ?? 0) <= (fixed.byPass.get(pass) ?? 0),
    )
    if (worse.length === 0) break
    for (const pass of worse) followed.delete(pass)
    best = fixed
  }

  const { expected, found } = best
  const note = (i: number) => expected[i] as ExpectedNote
  const otherHands = new Set(
    found.matches.flatMap((m) => (note(m.expected).other ? [m.played] : [])),
  )
  return {
    expected,
    matches: found.matches
      .filter((m) => !note(m.expected).other)
      .map((m) => {
        const { atMs, songMs } = note(m.expected)
        return atMs === songMs ? m : { ...m, offsetMs: m.offsetMs + atMs - songMs }
      }),
    bothHands: found.matches,
    missed: found.missed.filter((i) => !note(i).other),
    extra: found.extra,
    pressedAt: played.map(({ atMs }, i) => (otherHands.has(i) ? null : atMs)),
    played,
    followed,
  }
}

function ownByPass(expected: readonly ExpectedNote[]): ReadonlyMap<number, ExpectedNote[]> {
  const out = new Map<number, ExpectedNote[]>()
  for (const note of expected) {
    if (note.other) continue
    const same = out.get(note.pass)
    if (same === undefined) out.set(note.pass, [note])
    else same.push(note)
  }
  return out
}
