import type { Figure } from './Figure'
import type { LoopTempo } from './loopTempo'
import type { ReleaseCounts } from './ReleaseCounts'

/** Every measure of one time through a loop. Null: nothing to measure it by. */
export interface LoopFigures {
  readonly tempoPercent: number
  /** ms, positive is late. */
  readonly attack: Figure | null
  /** ms against the written end, positive is held over. */
  readonly release: Figure | null
  readonly releases: ReleaseCounts
  readonly tempo: LoopTempo | null
  /** Velocity, 1 to 127. */
  readonly loudness: (Figure & { readonly softest: number; readonly loudest: number }) | null
  /** Hand by hand: the gap between melody and accompaniment is no unevenness. */
  readonly loudnessByHand: { readonly right: Figure | null; readonly left: Figure | null }
  /** How far from the song's own shape, in velocity: only where the file has one. */
  readonly shape: Figure | null
  /** ms the left hand lands after the right. */
  readonly together: Figure | null
  /** ms from a chord's first note to its last. */
  readonly chords: Figure | null
  readonly pedal: {
    readonly changes: number
    /** How long it stayed up, ms, the middle one; null without a change. */
    readonly upMs: number | null
    /** ms from the file's own pedal changes, where it has them: positive is late. */
    readonly againstSong: Figure | null
    readonly downShare: number
    readonly sounding: number
  }
}
