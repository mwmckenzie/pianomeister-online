/** A tempo a session played. */
export interface SessionTempo {
  readonly tempoPercent: number
  /** Its times through that were measured; a tempo with fewer than ENOUGH.loops can't be picked. */
  readonly measured: number
}
