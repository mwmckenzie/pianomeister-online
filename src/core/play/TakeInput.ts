/** Units per ms of a take's times: 0.1 ms, the resolution browsers give a message's timestamp. */
export const TAKE_UNITS_PER_MS = 10

/** A note as played. Times are in whole units of 0.1 ms since the take's start. */
export interface TakeNote {
  readonly midi: number
  readonly velocity: number
  readonly on: number
  /** Null: still held when the take ended. */
  readonly off: number | null
}

/** A change of the sustain pedal, 0–127, in whole units of 0.1 ms since the take's start. */
export interface TakePedal {
  readonly value: number
  readonly at: number
}

/** The raw input of a take: what was played, nothing computed from it. */
export interface TakeInput {
  /** In the order they were pressed. */
  readonly notes: readonly TakeNote[]
  readonly pedals: readonly TakePedal[]
}
