import type { FirstPassCandidate } from './FirstPassCandidate'

/** One layer of a first pass: the full preset's group that starts at `velocity`, every `step` semitones (null: every sample). */
interface FirstPassLayer {
  readonly velocity: number
  readonly step: number | null
}

/**
 * The first-pass candidates (milestone 14, round 1). Layers are named by their samples in the
 * full preset's velocity groups: PP from 41, Mp from 68, Mf (with MF) from 85. With two layers
 * the first plays velocities up to where the second's group starts.
 */
export const FIRST_PASS_CANDIDATES: Readonly<
  Record<FirstPassCandidate, readonly FirstPassLayer[]>
> = {
  mf3: [{ velocity: 85, step: 3 }],
  mf4: [{ velocity: 85, step: 4 }],
  mf6: [{ velocity: 85, step: 6 }],
  mp3: [{ velocity: 68, step: 3 }],
  'mf-all': [{ velocity: 85, step: null }],
  'mp-all': [{ velocity: 68, step: null }],
  'pp-mf4': [
    { velocity: 41, step: 4 },
    { velocity: 85, step: 4 },
  ],
  'pp-mf6': [
    { velocity: 41, step: 6 },
    { velocity: 85, step: 6 },
  ],
}

export const DEFAULT_FIRST_PASS: FirstPassCandidate = 'mf3'
