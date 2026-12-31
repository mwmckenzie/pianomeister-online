import type { ExpectedKey } from './matchNotes'

/** One time a song note went by in a take: once each time through the loop. */
export interface ExpectedNote extends ExpectedKey {
  /** Index into the song's keys. */
  readonly note: number
  /**
   * The time through, from 0: each loop wrap starts one, and so does going back. Skipping ahead
   * stays in it. So a note goes by at most once in each.
   */
  readonly pass: number
  /** When it is looked for, ms since the take's start: where the player was, if they were followed. */
  readonly atMs: number
  /** When it went by in the song, ms since the take's start. */
  readonly songMs: number
  /** Of the hand not being practised. */
  readonly other: boolean
}
