import type { ExpectedNote } from './ExpectedNote'
import { expectedNotes } from './expectedNotes'
import { matchNotes, type NoteMatch } from './matchNotes'
import { MATCHING } from './MATCHING'
import { practisedIn } from './practisedIn'
import type { SongKey } from './SongKey'
import type { Take } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'
import { unpackTakeInput } from './unpackTakeInput'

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
  const expected = expectedNotes(take, keys, practisedIn(take), windowBeats)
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
