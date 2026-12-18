/** A week's highest tempo, and whether it was reached with the keyboard. */
export interface TempoPoint {
  readonly week: string
  readonly tempo: number
  readonly keyboard: boolean
}
