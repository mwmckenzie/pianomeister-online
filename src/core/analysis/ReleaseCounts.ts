/** Releases by where they fell; `earlyPedalled` are those of `early` whose sound the pedal held. */
export interface ReleaseCounts {
  readonly inTime: number
  readonly early: number
  readonly earlyPedalled: number
  readonly heldOver: number
}
