import { FIRST_PASS_CANDIDATES } from '@/audio/FIRST_PASS_CANDIDATES'
import type { FirstPassCandidate } from '@/audio/FirstPassCandidate'

/** The piano's loading options from the address (milestone 14: Matt's listening checks). */
interface SampleOptions {
  readonly firstPass?: FirstPassCandidate
  readonly softLowPass: boolean
  readonly stayOnFirst: boolean
  readonly countStarts: boolean
}

/**
 * Reads the address's flags, after the `#/…?` of the hash route or in the query before it:
 * `samples=first` stays on the first pass, `firstpass=<candidate>` picks one (FIRST_PASS_CANDIDATES),
 * `softlpf=off` drops the soft notes' low-pass, `stats=1` counts note starts for tests.
 */
export function sampleOptions(
  url: { readonly search: string; readonly hash: string } = location,
): SampleOptions {
  const params = new URLSearchParams(url.search)
  const inHash = url.hash.indexOf('?')
  if (inHash >= 0)
    for (const [k, v] of new URLSearchParams(url.hash.slice(inHash + 1))) params.set(k, v)
  const pick = params.get('firstpass')
  const firstPass =
    pick !== null && Object.prototype.hasOwnProperty.call(FIRST_PASS_CANDIDATES, pick)
      ? (pick as FirstPassCandidate)
      : undefined
  return {
    ...(firstPass === undefined ? {} : { firstPass }),
    softLowPass: params.get('softlpf') !== 'off',
    stayOnFirst: params.get('samples') === 'first',
    countStarts: params.get('stats') === '1',
  }
}
