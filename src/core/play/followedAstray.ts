import type { ExpectedNote } from './ExpectedNote'
import { FOLLOWING } from './FOLLOWING'
import { followLimitMs } from './followLimitMs'
import type { TimedKey } from './matchNotes'
import { pairInOrder } from './pairInOrder'

/** Presses this close together are a chord, in no order, ms. */
const CHORD_MS = 70

/**
 * Whether a player was followed to the wrong place, such as a phrase's repeat: the order of the
 * pitches, which knows no times, gives many of their presses to notes well away from the ones they
 * were matched with. Null if the order itself finds too little of the song to tell.
 */
export function followedAstray(
  /** The notes of one time through. */
  notes: readonly ExpectedNote[],
  played: readonly TimedKey[],
  /** The note each press was matched with. */
  matched: ReadonlyMap<number, ExpectedNote>,
  beatMs: number,
): boolean | null {
  const written = [...notes].sort((a, b) => a.songMs - b.songMs || a.midi - b.midi)
  const first = written[0]
  const last = written[written.length - 1]
  if (first === undefined || last === undefined) return null
  const reach = followLimitMs(last.songMs - first.songMs)
  const near = played
    .map((press, index) => ({ ...press, index }))
    .filter(({ atMs }) => atMs >= first.songMs - reach && atMs <= last.songMs + reach)
    .sort((a, b) => a.atMs - b.atMs)
  const pressed = near
    .reduce<(typeof near)[]>((chords, press, i) => {
      const before = near[i - 1]
      if (before === undefined || press.atMs - before.atMs > CHORD_MS) chords.push([press])
      else chords[chords.length - 1]?.push(press)
      return chords
    }, [])
    .flatMap((chord) => chord.sort((a, b) => a.midi - b.midi))
  const pairs = pairInOrder(
    written.map((n) => n.midi),
    pressed.map((p) => p.midi),
  )
  if (pairs.length < FOLLOWING.fit * written.length) return null
  let compared = 0
  let away = 0
  for (const [w, p] of pairs) {
    const note = matched.get((pressed[p] as (typeof pressed)[number]).index)
    if (note === undefined) continue
    compared++
    const apart = Math.abs(note.songMs - (written[w] as ExpectedNote).songMs)
    if (apart > FOLLOWING.astrayBeats * beatMs) away++
  }
  if (compared === 0) return null
  return away > FOLLOWING.astrayShare * compared
}
