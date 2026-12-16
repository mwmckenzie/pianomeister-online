/** Latency calibration: tapping along with metronome clicks (milestone 17). */
export const CALIBRATION = {
  clicks: 8,
  bpm: 90,
  /** The first clicks give the tempo; their taps don't count. */
  ignored: 2,
  /** Taps further than this from their middle ask for another try, ms either way. */
  maxSpreadMs: 40,
  /** The input offset's range, ms. */
  minMs: -100,
  maxMs: 200,
} as const
