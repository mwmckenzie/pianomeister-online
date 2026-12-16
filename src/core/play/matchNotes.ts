import { MATCH_WINDOWS } from './MATCH_WINDOWS'

/** A key and when it was (or should be) pressed, in ms on one clock. */
export interface TimedKey {
  readonly midi: number
  readonly atMs: number
}

export interface NoteMatch {
  /** Indexes into the lists given. */
  readonly expected: number
  readonly played: number
  /** Positive: late. */
  readonly offsetMs: number
}

export interface MatchedNotes {
  readonly matches: readonly NoteMatch[]
  /** Expected notes nobody played. */
  readonly missed: readonly number[]
  /** Played notes that belong to no expected one. */
  readonly extra: readonly number[]
}

/**
 * Pairs played notes with expected ones: same pitch, one to one, the smallest offsets first, never
 * further apart than `outerMs`.
 */
export function matchNotes(
  expected: readonly TimedKey[],
  played: readonly TimedKey[],
  outerMs: number = MATCH_WINDOWS.outer,
): MatchedNotes {
  const byPitch = new Map<number, number[]>()
  expected.forEach((note, i) => {
    const same = byPitch.get(note.midi)
    if (same === undefined) byPitch.set(note.midi, [i])
    else same.push(i)
  })
  const time = (i: number) => (expected[i] as TimedKey).atMs
  for (const same of byPitch.values()) same.sort((a, b) => time(a) - time(b))

  const pairs: NoteMatch[] = []
  played.forEach((press, p) => {
    const same = byPitch.get(press.midi) ?? []
    // The first expected note of this pitch that isn't too early for the press.
    let lo = 0
    let hi = same.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (time(same[mid] as number) < press.atMs - outerMs) lo = mid + 1
      else hi = mid
    }
    for (let i = lo; i < same.length; i++) {
      const e = same[i] as number
      const offsetMs = press.atMs - time(e)
      if (offsetMs < -outerMs) break
      pairs.push({ expected: e, played: p, offsetMs })
    }
  })
  pairs.sort(
    (a, b) =>
      Math.abs(a.offsetMs) - Math.abs(b.offsetMs) || a.expected - b.expected || a.played - b.played,
  )
  const takenExpected = new Set<number>()
  const takenPlayed = new Set<number>()
  const matches = pairs.filter((pair) => {
    if (takenExpected.has(pair.expected) || takenPlayed.has(pair.played)) return false
    takenExpected.add(pair.expected)
    takenPlayed.add(pair.played)
    return true
  })
  matches.sort((a, b) => a.played - b.played)
  return {
    matches,
    missed: expected.flatMap((_, i) => (takenExpected.has(i) ? [] : [i])),
    extra: played.flatMap((_, i) => (takenPlayed.has(i) ? [] : [i])),
  }
}
