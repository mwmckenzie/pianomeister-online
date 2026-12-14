import type { SmplrGroup, SmplrPreset } from 'smplr'

import { FIRST_PASS_CANDIDATES } from './FIRST_PASS_CANDIDATES'
import type { FirstPassCandidate } from './FirstPassCandidate'
import { spreadRegions } from './spreadRegions'

/** The lowest and highest keys of a piano (A0, C8). */
const LOWEST = 21
const HIGHEST = 108
/** Today's softest group (smplr's piano): velocities up to 40 through a 1 kHz low-pass. */
const SOFT_TOP = 40
const SOFT_CUTOFF_HZ = 1000

type Sample = { readonly pitch: number; readonly sample: string }

/** A group's samples, in pitch order. */
function layerOf(full: SmplrPreset, velocity: number): Sample[] {
  const group = full.groups.find((g) => g.velRange?.[0] === velocity)
  if (group === undefined) throw new Error(`no piano group starts at velocity ${velocity}`)
  return group.regions
    .map((r) => ({ pitch: r.pitch ?? 0, sample: r.sample }))
    .sort((a, b) => a.pitch - b.pitch)
}

/** The sample nearest each pitch every `step` semitones from A0 to C8 (the top key included). */
function every(samples: readonly Sample[], step: number): Sample[] {
  const picked = new Map<string, Sample>()
  for (let target = LOWEST; target < HIGHEST + step; target += step) {
    const at = Math.min(target, HIGHEST)
    let best = samples[0] as Sample
    for (const s of samples) if (Math.abs(s.pitch - at) < Math.abs(best.pitch - at)) best = s
    picked.set(best.sample, best)
  }
  return [...picked.values()].sort((a, b) => a.pitch - b.pitch)
}

/**
 * The first pass's preset (milestone 14): a subset of the full piano's samples, each stretched
 * over its neighbours, so every key plays at every velocity. One group per layer, the layers
 * splitting the velocities between them; with `softLowPass`, velocities up to 40 also get today's
 * 1 kHz low-pass (the same files, darker). Everything else (defaults, sample locations) is the
 * full preset's.
 */
export function firstPassPreset(
  full: SmplrPreset,
  candidate: FirstPassCandidate,
  softLowPass: boolean,
): SmplrPreset {
  const layers = FIRST_PASS_CANDIDATES[candidate]
  const groups: SmplrGroup[] = []
  layers.forEach((layer, i) => {
    const all = layerOf(full, layer.velocity)
    const regions = spreadRegions(layer.step === null ? all : every(all, layer.step))
    const low = i === 0 ? 1 : layer.velocity
    const high = i === layers.length - 1 ? 127 : (layers[i + 1]?.velocity ?? 128) - 1
    if (softLowPass && low <= SOFT_TOP) {
      groups.push({ velRange: [low, SOFT_TOP], lpfCutoffHz: SOFT_CUTOFF_HZ, regions })
      if (high > SOFT_TOP) groups.push({ velRange: [SOFT_TOP + 1, high], regions })
    } else {
      groups.push({ velRange: [low, high], regions })
    }
  })
  return { ...full, groups }
}

/** Every sample a preset uses, once each. */
export function presetSamples(preset: SmplrPreset): string[] {
  return [...new Set(preset.groups.flatMap((g) => g.regions.map((r) => r.sample)))]
}

/**
 * The preset with only the samples in `have`, the rest of each group's samples spread again over
 * the keys of those missing (a first-pass file that failed twice).
 */
export function keepSamples(preset: SmplrPreset, have: ReadonlySet<string>): SmplrPreset {
  return {
    ...preset,
    groups: preset.groups
      .map((g) => ({
        ...g,
        regions: spreadRegions(
          g.regions
            .filter((r) => have.has(r.sample))
            .map((r) => ({ pitch: r.pitch ?? 0, sample: r.sample }))
            .sort((a, b) => a.pitch - b.pitch),
        ),
      }))
      .filter((g) => g.regions.length > 0),
  }
}
