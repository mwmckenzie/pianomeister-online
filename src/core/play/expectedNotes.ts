import type { ExpectedNote } from './ExpectedNote'
import { MATCHING } from './MATCHING'
import { playsHand } from './playsHand'
import type { PractisedHands } from './PractisedHands'
import type { SongKey } from './SongKey'
import { songSecAt } from './songSecAt'
import { startsPass } from './startsPass'
import type { TakeAnchor } from './Take'
import { TAKE_UNITS_PER_MS } from './TakeInput'

/**
 * The anchors' times are kept to 0.1 ms: without this, a loop's end rounded up brings in the first
 * note after the loop.
 */
const ROUNDING_SEC = 0.0002
/** Notes this close together are one key pressed once (a unison of two voices or hands). */
const SAME_MS = 1

type PassingNote = Omit<ExpectedNote, 'earlyMs' | 'lateMs'> & { readonly windowMs: number }

/** A stretch of play: where the song was, as a take has it. */
export interface Stretch {
  readonly anchors: readonly TakeAnchor[]
  /** In 0.1 ms, as the anchors' times. */
  readonly end: number
}

/**
 * The song's notes as they went by in a stretch, in order, each with the window a press may be in.
 * The one place windows are worked out: for takes, and for a press as it comes (LiveMatcher).
 * `shift` moves the windows to where the player was (matchTake).
 */
export function expectedNotes(
  take: Stretch,
  keys: readonly SongKey[],
  hands: PractisedHands,
  windowBeats: number,
  shift: (pass: number, atMs: number) => number = () => 0,
): readonly ExpectedNote[] {
  const passing: PassingNote[] = []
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
      const songMs =
        anchor.at / TAKE_UNITS_PER_MS + ((key.startSec - anchor.songSec) / anchor.rate) * 1000
      passing.push({
        note,
        pass,
        midi: key.midi,
        songMs,
        atMs: songMs + shift(pass, songMs),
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
