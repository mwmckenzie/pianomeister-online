// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { FIRST_PASS_CANDIDATES } from './FIRST_PASS_CANDIDATES'
import type { FirstPassCandidate } from './FirstPassCandidate'
import { firstPassPreset, keepSamples, presetSamples } from './firstPassPreset'
import { selfHostedPianoPreset } from './selfHostedPianoPreset'

const full = selfHostedPianoPreset('/samples')

/** The groups matching `key` at `velocity`, as smplr matches them. */
const matches = (preset: ReturnType<typeof firstPassPreset>, key: number, velocity: number) =>
  preset.groups
    .filter(
      (g) => (g.velRange ?? [0, 127])[0] <= velocity && velocity <= (g.velRange ?? [0, 127])[1],
    )
    .flatMap((g) =>
      g.regions.filter(
        (r) =>
          (r.keyRange as [number, number])[0] <= key && key <= (r.keyRange as [number, number])[1],
      ),
    )

describe('firstPassPreset (milestone 14)', () => {
  // Round 1's table: files per candidate.
  const FILES: Record<FirstPassCandidate, number> = {
    mf3: 29,
    mf4: 22,
    mf6: 16,
    mp3: 29,
    'mf-all': 62,
    'mp-all': 62,
    'pp-mf4': 43,
    'pp-mf6': 31,
  }

  it.each(Object.keys(FIRST_PASS_CANDIDATES) as FirstPassCandidate[])(
    '%s: its round 1 file count, all from the full piano, every key at every velocity once',
    (candidate) => {
      for (const soft of [true, false]) {
        const first = firstPassPreset(full, candidate, soft)
        const names = presetSamples(first)
        expect(names).toHaveLength(FILES[candidate])
        const all = new Set(presetSamples(full))
        expect(names.every((n) => all.has(n))).toBe(true)
        for (let key = 21; key <= 108; key++) {
          for (const velocity of [1, 40, 41, 67, 84, 85, 100, 127]) {
            expect(matches(first, key, velocity)).toHaveLength(1)
          }
        }
      }
    },
  )

  it('mf3: Mf-group samples only, none more than 2 semitones from a key it plays', () => {
    const first = firstPassPreset(full, 'mf3', false)
    const mfGroup = full.groups.find((g) => g.velRange?.[0] === 85)
    const mf = new Set(mfGroup?.regions.map((r) => r.sample))
    expect(presetSamples(first).every((n) => mf.has(n))).toBe(true)
    for (let key = 21; key <= 108; key++) {
      const [region] = matches(first, key, 90)
      expect(Math.abs((region?.pitch ?? 0) - key)).toBeLessThanOrEqual(2)
    }
  })

  it("the soft notes' low-pass: velocities up to 40 at 1 kHz, the rest open; off, none", () => {
    const soft = firstPassPreset(full, 'mf3', true)
    expect(soft.groups.map((g) => [g.velRange, g.lpfCutoffHz])).toEqual([
      [[1, 40], 1000],
      [[41, 127], undefined],
    ])
    expect(
      firstPassPreset(full, 'mf3', false).groups.map((g) => [g.velRange, g.lpfCutoffHz]),
    ).toEqual([[[1, 127], undefined]])
  })

  it('two layers: PP below velocity 85, Mf from 85', () => {
    const two = firstPassPreset(full, 'pp-mf4', false)
    expect(two.groups.map((g) => g.velRange)).toEqual([
      [1, 84],
      [85, 127],
    ])
    expect(two.groups[0]?.regions.every((r) => r.sample.startsWith('PP '))).toBe(true)
  })

  it('keepSamples: a missing file’s keys go to its neighbours', () => {
    const first = firstPassPreset(full, 'mf3', false)
    const names = presetSamples(first)
    const gone = names[10] as string
    const kept = keepSamples(first, new Set(names.filter((n) => n !== gone)))
    expect(presetSamples(kept)).toHaveLength(names.length - 1)
    for (let key = 21; key <= 108; key++) expect(matches(kept, key, 90)).toHaveLength(1)
  })
})
