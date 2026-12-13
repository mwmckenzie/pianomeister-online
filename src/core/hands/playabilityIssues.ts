import type { HandLetter } from './HandLetter'

/** One place a hand can't play as assigned (milestone 12's playability check). */
export interface PlayabilityIssue {
  readonly hand: HandLetter
  /** `width`: a chord wider than a tenth; `notes`: more than five notes sounding at once. */
  readonly kind: 'width' | 'notes'
  /** The chord's first onset, in ticks. */
  readonly tick: number
  /** Semitones (width) or a note count (notes). */
  readonly value: number
}

/** Notes starting this close together (seconds) are one chord. */
const CHORD_WINDOW = 0.04
/** A note ending this soon (seconds) after an onset is legato overlap, not held. */
const LEGATO = 0.06
const MAX_NOTES = 5
/** A major tenth. */
const MAX_WIDTH = 16

/**
 * Where each hand is asked for more than a hand can do (milestone 12, round 5): a chord wider
 * than a tenth, or more than five notes sounding at a chord's onset. A key struck again is no
 * longer held from before, and notes ending within 60 ms count as legato overlap. Notes held by
 * the pedal in the file count as held: such places are the score as written, not a wrong hand.
 */
export function playabilityIssues(
  notes: readonly {
    readonly midi: number
    readonly startTick: number
    readonly endTick: number
    readonly hand: HandLetter
  }[],
  seconds: (tick: number) => number,
): PlayabilityIssue[] {
  const issues: PlayabilityIssue[] = []
  for (const hand of ['R', 'L'] as const) {
    const mine = notes
      .filter((n) => n.hand === hand && n.endTick > n.startTick)
      .map((n) => ({ ...n, on: seconds(n.startTick), off: seconds(n.endTick) }))
      .sort((a, b) => a.on - b.on || a.midi - b.midi)
    for (let i = 0; i < mine.length;) {
      const first = mine[i]!
      let j = i
      while (j < mine.length && mine[j]!.on - first.on <= CHORD_WINDOW) j++
      const chord = mine.slice(i, j)
      const width = Math.max(...chord.map((n) => n.midi)) - Math.min(...chord.map((n) => n.midi))
      if (width > MAX_WIDTH)
        issues.push({ hand, kind: 'width', tick: first.startTick, value: width })
      const t = chord[chord.length - 1]!.on
      const held = mine.filter(
        (n) =>
          n.on <= t + 1e-9 &&
          n.off - t > LEGATO &&
          !mine.some((m) => m.midi === n.midi && m.on > n.on && m.on <= t + 1e-9),
      )
      if (held.length > MAX_NOTES) {
        issues.push({ hand, kind: 'notes', tick: first.startTick, value: held.length })
      }
      i = j
    }
  }
  return issues
}
