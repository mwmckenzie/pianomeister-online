import { describe, expect, it } from 'vitest'

import { SETTING_KEYS } from '../settings/SETTING_KEYS'
import { BENCH_SCHEMA, BENCH_VERSION, type BenchRun, type CellResult } from './BenchResult'
import { buildSuite, suiteSec } from './buildSuite'
import { cellKey } from './cellKey'
import { classifyGpu } from './classifyGpu'
import { compareRuns } from './compareRuns'
import { densestSecond } from './densestSecond'
import { groupCells, isNoisy } from './groupCells'
import { mulberry32 } from './mulberry32'
import { readBenchRun } from './readBenchRun'
import { costStats, frameBudget, frameStats, percentile } from './stats'
import { summaryText } from './summaryText'

const result = (p95: number, over: Partial<CellResult> = {}, round = 1): CellResult => ({
  cell: {
    look: 'builtin:study',
    quality: 'high',
    segment: 'dense',
    probe: null,
    overrides: {},
    round,
  },
  seconds: 5,
  frames: { ...frameStats([16.7], 16.7), p95 },
  warmUpLongest: 20,
  cpu: { mean: 1, median: 1, p95: 2 },
  hud: { mean: 0.2, median: 0.2, p95: 0.4 },
  gpuMs: null,
  longTasks: null,
  motionErrorP95: null,
  audio: {
    marginMin: 0.1,
    marginP5: 0.1,
    handed: 10,
    late: 0,
    expected: 10,
    missing: 0,
    driftMs: 0,
    outputLatencyMs: null,
  },
  renderer: {
    drawCalls: 50,
    triangles: 1,
    points: 0,
    programs: 1,
    geometries: 1,
    textures: 1,
    width: 1,
    height: 1,
    targetBytes: 0,
  },
  heapStart: null,
  heapEnd: null,
  ...over,
})

const run = (cells: readonly CellResult[], over: Partial<BenchRun> = {}): BenchRun => ({
  schema: BENCH_SCHEMA,
  version: BENCH_VERSION,
  id: 'r',
  at: '2026-11-25T10:00:00.000Z',
  suite: 'smoke',
  label: 'strong',
  notes: '',
  app: { version: '0', commit: 'abc', dev: false },
  device: {
    gpu: 'X',
    gpuClass: 'unknown',
    gpuRule: '',
    webgl2: true,
    gpuTimer: false,
    floatTargets: true,
    maxTextureSize: 1,
    cores: 4,
    memoryGb: null,
    screen: [1, 1],
    viewport: [1, 1],
    pixelRatio: 1,
    refreshMs: 16.7,
    reducedMotion: false,
    userAgent: '',
  },
  startUp: { firstPaint: null, songOpened: null, samplesLoaded: null },
  flags: [],
  cells,
  ...over,
})

describe('frame statistics', () => {
  it('takes nearest-rank percentiles', () => {
    const values = Array.from({ length: 100 }, (_, i) => 100 - i)
    expect([50, 95, 99, 100].map((p) => percentile(values, p))).toEqual([50, 95, 99, 100])
    expect(percentile([], 95)).toBe(0)
    expect(percentile([7], 1)).toBe(7)
  })

  it('judges a fast screen at 60 Hz and a slow one at its own rate', () => {
    expect(frameBudget(8.3)).toBeCloseTo(16.67, 2)
    expect(frameBudget(33.3)).toBe(33.3)
    const intervals = [8, 8, 24, 26, 40]
    expect(frameStats(intervals, 8.3)).toMatchObject({
      frames: 5,
      longest: 40,
      over18: 0.6,
      over35: 0.2,
      dropped: 0.4,
    })
    expect(frameStats(intervals, 33.3).dropped).toBe(0)
    expect(frameStats([], 16).fps).toBe(0)
    expect(costStats([1, 2, 3]).median).toBe(2)
  })
})

describe('GPU classes', () => {
  it.each([
    [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'software',
    ],
    ['ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11)', 'software'],
    ['llvmpipe (LLVM 15.0.7, 256 bits)', 'software'],
    [
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 (0x00002684) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'strong',
    ],
    ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x0000A7A0) Direct3D11, D3D11)', 'mainstream'],
    ['ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11 vs_5_0 ps_5_0)', 'weak'],
    ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11)', 'weak'],
    ['ANGLE (Intel, Intel(R) Arc(TM) Graphics (0x00007D55) Direct3D11)', 'mainstream'],
    ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11)', 'strong'],
    ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11)', 'mainstream'],
    ['ANGLE (AMD, AMD Radeon RX 6800 XT Direct3D11)', 'strong'],
    ['Adreno (TM) 650', 'mainstream'],
    ['Adreno (TM) 506', 'weak'],
    ['Mali-G52', 'weak'],
    ['Mali-G710', 'mainstream'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', 'mainstream'],
    ['Apple GPU', 'unknown'],
    ['Something New 9000', 'unknown'],
    [null, 'unknown'],
  ] as const)('%s is %s', (renderer, expected) => {
    expect(classifyGpu(renderer).gpuClass).toBe(expected)
  })
})

describe('suites', () => {
  it('only overrides settings that exist', () => {
    const keys = new Set<string>(SETTING_KEYS)
    for (const cell of buildSuite('full', 'high')) {
      for (const key of Object.keys(cell.overrides)) expect(keys).toContain(key)
    }
  })

  it('the clock suite: each condition in two rounds of 10 s cells, muted then audible', () => {
    const cells = buildSuite('clock', 'high')
    expect(cells).toHaveLength(20)
    expect(cells.every((c) => c.look === 'builtin:study' && c.quality === 'lite')).toBe(true)
    expect(cells.every((c) => c.seconds === 10)).toBe(true)
    const half = [
      ['dense', null, 1],
      ['dense', 'no voices', 1],
      ['idle', null, 1],
      ['dense', 'main thread blocked', 1],
      ['dense', null, 2],
      ['dense', 'no voices', 2],
      ['idle', null, 2],
      ['dense', 'main thread blocked', 2],
      ['dense', 'no frames', 1],
      ['dense', 'no frames', 2],
    ]
    expect(cells.slice(0, 10).map((c) => [c.segment, c.probe, c.round])).toEqual(half)
    expect(cells.slice(10).map((c) => [c.segment, c.probe, c.round])).toEqual(half)
    expect(cells.slice(0, 10).every((c) => c.audible === false)).toBe(true)
    expect(cells.slice(10).every((c) => c.audible === true)).toBe(true)
    expect(suiteSec(cells) / 60).toBeLessThan(5)
    // The halves are separate measurements; other suites' keys don't change.
    expect(cells.map(cellKey)[0]).toBe('study | lite | dense |  | muted')
    expect(cells.map(cellKey)[10]).toBe('study | lite | dense |  | audible')
    expect(buildSuite('smoke', 'lite').map(cellKey)[0]).toBe('study | lite | normal | ')
  })

  it('the auto suite: about 90 s at Auto, each cell its own song, a pause, a loop, a seam', () => {
    const cells = buildSuite('auto', 'high')
    expect(cells.every((c) => c.quality === 'auto' && c.look === 'builtin:study')).toBe(true)
    expect(cells.map((c) => c.segment)).toEqual([
      'dense',
      'normal',
      'loop',
      'pauseResume',
      'crossfade',
      'dense',
    ])
    expect(new Set(cells.map(cellKey)).size).toBe(5)
    expect(suiteSec(cells) / 60).toBeLessThan(2)
  })

  it('covers every look, in the time the page promises', () => {
    const full = buildSuite('full', 'high')
    expect(new Set(full.map((c) => c.look)).size).toBe(14)
    expect(suiteSec(buildSuite('smoke', 'balanced'))).toBeLessThan(40)
    expect(suiteSec(buildSuite('standard', 'balanced')) / 60).toBeLessThan(17) // five levels since Phase 3 (four presets before: 13)
    expect(suiteSec(full) / 60).toBeLessThan(28)
    expect(buildSuite('smoke', 'balanced').every((c) => c.quality === 'balanced')).toBe(true)
  })
})

describe('reading and comparing', () => {
  it('reads its own file back and refuses others', () => {
    const file: unknown = JSON.parse(JSON.stringify(run([result(17)])))
    expect(readBenchRun(file)).toMatchObject({ label: 'strong' })
    expect(readBenchRun({ schema: 'x' })).toMatch(/Not a/)
    expect(readBenchRun({ ...run([]), version: 2 })).toMatch(/version 2/)
    expect(readBenchRun({ ...run([]), cells: [{}] })).toMatch(/damaged/)
    expect(readBenchRun({ ...run([]), device: {} })).toMatch(/damaged/)
    expect(readBenchRun(null)).toMatch(/Not a/)
  })

  it('averages rounds and marks noisy cells', () => {
    const [group] = groupCells([result(10), result(20, {}, 2)])
    expect(group).toMatchObject({ p95: 15, spread: 1 })
    expect(group && isNoisy(group)).toBe(true)
  })

  it('shows changes above the noise, and warns about other devices', () => {
    const base = run([result(20)])
    expect(compareRuns(base, run([result(21)])).changes).toEqual([])
    const more = { ...result(1).renderer, drawCalls: 51 }
    const worse = compareRuns(base, run([result(30, { renderer: more })]))
    expect(worse.changes.map((c) => c.metric)).toEqual(['p95', 'drawCalls'])
    expect(worse.changes[0]?.change).toBeCloseTo(0.5)
    const other = run([result(20)], {
      device: { ...base.device, gpu: 'Y' },
      app: { ...base.app, dev: true },
    })
    expect(compareRuns(base, other).warnings).toHaveLength(2)
    // Rounds far apart: a difference within their spread isn't called a change.
    const noisy = run([result(20), result(35, {}, 2)])
    expect(compareRuns(noisy, run([result(33), result(30, {}, 2)])).changes).toEqual([])
  })

  it('writes a summary, worst first', () => {
    const normal = { ...result(1).cell, segment: 'normal' as const }
    const text = summaryText(run([result(17), result(30, { cell: normal })]))
    expect(text.indexOf('normal')).toBeLessThan(text.indexOf('dense'))
    expect(text).not.toContain('clock rate')
  })

  it("adds Auto: the probe, then each cell's levels and changes (milestone 11 Phase 3b)", () => {
    const cell = result(17)
    const auto = {
      ...cell,
      cell: { ...cell.cell, quality: 'auto' as const },
      intervals: [16.7, 16.7, 33.4],
      auto: {
        levelStart: 'high' as const,
        levelEnd: 'balanced' as const,
        changes: [{ from: 'high' as const, to: 'balanced' as const, reason: 'stutter' as const }],
        budgetMs: 16.67,
      },
    }
    const text = summaryText(
      run([auto], {
        auto: {
          level: 'high',
          rule: 'GeForce GTX / RTX',
          measured: [{ level: 'high', p90: 7.8, budgetMs: 16.67, frames: 150 }],
          ms: 3952,
        },
      }),
    )
    expect(text).toContain(
      'Auto: probed high (GeForce GTX / RTX) in 3952 ms · p90/budget high 7.8/16.7',
    )
    expect(text).toContain(
      'high → balanced | 1 (balanced, stutter) | 16.7 | 33.4 | 16.7 | study | auto | dense',
    )
  })

  it('adds the audio clock per cell where it was read (milestone 11 Phase 4)', () => {
    const clock = {
      samples: 101,
      rate: 0.93,
      stalls: 2,
      stalledMs: 700,
      longestStallMs: 500,
      evenLossMs: 0,
      catchUps: 0,
      outputRate: null,
      outputLagMs: 42.5,
      outputLagMaxMs: 60,
      underruns: null,
      underrunMs: null,
      baseLatencyMs: null,
      outputLatencyMs: 40,
    }
    const cell = result(17)
    const text = summaryText(run([{ ...cell, audio: { ...cell.audio, clock } }]))
    expect(text).toContain(
      '0.930 | 2 (700, 500) | 0 | 0 | n/a | 42.5 | n/a | study | high | dense |  · round 1',
    )
  })
})

it('finds the densest stretch and repeats its random numbers', () => {
  expect(densestSecond([0, 5, 5.2, 5.4, 9], 1)).toBe(5)
  expect(densestSecond([], 1)).toBe(0)
  const a = mulberry32(3)
  const b = mulberry32(3)
  expect([a(), a()]).toEqual([b(), b()])
})
