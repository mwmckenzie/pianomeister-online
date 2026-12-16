import type { Transport } from '../transport/Transport'
import { MATCH_WINDOWS } from './MATCH_WINDOWS'
import { judgedHands } from './judgedHands'
import { playsHand } from './playsHand'
import type { YouPlay } from './YouPlay'

/** What a press was, for the two optional effects; null says nothing about it. */
export type PressVerdict = 'right' | 'wrong' | null

const OUTER_SEC = MATCH_WINDOWS.outer / 1000

/**
 * Judges presses as they come, for the two optional effects only (milestone 17): nothing else in
 * the app says whether a note was right while the player plays, and takes don't keep it. One to
 * one like matchNotes, but each press takes the nearest free note then: it can't wait for the next.
 */
export class LiveMatcher {
  /** Song notes already played, and when; a loop brings a note back later. */
  private readonly taken = new Map<unknown, number>()

  constructor(private readonly transport: Pick<Transport, 'segmentsBetween' | 'notesStartingIn'>) {}

  /** The song jumped: every note is free again. */
  reset(): void {
    this.taken.clear()
  }

  /** A key pressed at audio time `clock`, the input offset already taken off. */
  press(midi: number, clock: number, youPlay: YouPlay): PressVerdict {
    const hands = judgedHands(youPlay)
    let best: { readonly note: unknown; readonly distance: number } | null = null
    let otherHand = false
    let countIn = false
    let playing = false
    // Both sides of a loop wrap: the pass that just ended and the one about to start.
    for (const s of this.transport.segmentsBetween(clock - OUTER_SEC, clock + OUTER_SEC)) {
      playing = true
      const countInEnd = s.preRoll?.endSec ?? -Infinity
      if (clock >= s.clockStart && clock < s.clockEnd) {
        countIn = s.songStart + (clock - s.clockStart) * s.rate < countInEnd
      }
      for (const { note, startSec } of this.transport.notesStartingIn(s.songStart, s.songEnd)) {
        if (note.midi !== midi || startSec < countInEnd) continue
        // The first note after the loop, by a rounding of its end.
        if (s.soundLimitSec !== null && startSec >= s.soundLimitSec) continue
        if (!playsHand(hands, note.hand)) {
          otherHand = true
          continue
        }
        const takenAt = this.taken.get(note)
        if (takenAt !== undefined && Math.abs(clock - takenAt) <= 2 * OUTER_SEC) continue
        const distance = Math.abs(s.clockStart + (startSec - s.songStart) / s.rate - clock)
        if (best === null || distance < best.distance) best = { note, distance }
      }
    }
    if (best !== null) {
      this.taken.set(best.note, clock)
      return 'right'
    }
    // The other hand's note, a count-in, or no song going: not a wrong key.
    return !playing || otherHand || countIn ? null : 'wrong'
  }
}
