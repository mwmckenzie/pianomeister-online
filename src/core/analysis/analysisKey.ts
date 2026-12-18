import type { Take } from '../play/Take'
import type { MeterOverride } from '../timing/MeterOverride'
import type { AnalysisOptions } from './analyseTake'
import { ANALYSIS_VERSION } from './ANALYSIS_VERSION'

/**
 * Everything a take's stored analysis depends on: with another key it is worked out again. The take
 * itself only grows, so its end says which state of it this was. `hands` has a letter per note.
 */
export function analysisKey(
  take: Pick<Take, 'end' | 'loops' | 'everyLoop'>,
  song: { readonly hands: string; readonly override: MeterOverride | null },
  options: AnalysisOptions,
  version = ANALYSIS_VERSION,
): string {
  const { hands, override } = song
  const meter = override && [
    override.timeSignature.numerator,
    override.timeSignature.denominator,
    override.barOneStartTick,
  ]
  return JSON.stringify([
    version,
    take.end,
    take.loops?.length ?? 0,
    hash(hands),
    meter,
    options.windowBeats,
    // Only there does the minimum still decide.
    ...(take.everyLoop === true ? [options.keepFrom] : []),
  ])
}

/** FNV-1a, two ways: it only tells one song's hands apart. */
function hash(text: string): string {
  let a = 0x811c9dc5
  let b = 0x1b873593
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 0x01000193)
    b = Math.imul(b ^ (c + i), 0x85ebca6b) ^ (b >>> 13)
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`
}
