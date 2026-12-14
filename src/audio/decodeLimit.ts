/**
 * How many second-pass samples are fetched and decoded at once (milestone 14): a quarter of the
 * device's cores, between 2 and 6. All at once leaves a slow main thread no room for frames, as
 * every finished decode is handed back to it (round 1: 6 frames in 0.76 s at CPU 4×).
 */
export function decodeLimit(cores: number | undefined): number {
  return Math.min(6, Math.max(2, Math.round((cores ?? 4) / 4)))
}
