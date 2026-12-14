import { BUILT_IN_LOOKS } from '../looks/BUILT_IN_LOOKS'
import type { NoteFill } from '../settings/NoteFill'
import type { QualityChoice } from '../settings/QualityChoice'
import type { QualityLevel } from '../settings/QualityLevel'
import { QUALITY_LEVEL_ORDER } from '../settings/QUALITY_LEVELS'
import type { BenchCell, BenchSegment, BenchSuite } from './BenchCell'
import { CLOCK_CELL_SEC, CLOCK_PROBES } from './CLOCK_PROBES'
import { SECOND_PASS_PROBES } from './SECOND_PASS_PROBE'
import { cellSec } from './SEGMENTS'

const QUALITIES = QUALITY_LEVEL_ORDER
/** Seconds of the `auto` suite's longer cells: long enough for a 3 s stutter and its step. */
const AUTO_PLAY_SEC = 20
const STUDY = 'builtin:study'
/** Study and Classic, and a guess at the two costliest until a full run on a weak GPU says. */
const STANDARD_LOOKS = [STUDY, 'builtin:classic', 'builtin:inferno', 'builtin:crystal']
const OTHER_SEGMENTS: readonly BenchSegment[] = [
  'light',
  'loop',
  'crossfade',
  'pauseResume',
  'idle',
]

const FILLS: readonly NoteFill[] = [
  'solid',
  'gradient',
  'hotCore',
  'outline',
  'neon',
  'stripes',
  'smoke',
  'crystal',
  'bubbles',
  'liquid',
]

/** Everything on, so each feature can be taken away in turn. */
const EVERYTHING: BenchCell['overrides'] = {
  'names.mode': 'both',
  'handCages.show': true,
  'pedal.show': true,
  'highway.vignette': 0.3,
  'effects.enabled': true,
}

const WITHOUT: Readonly<Record<string, BenchCell['overrides']>> = {
  'no bloom': { 'render.bloomResolution': 'off' },
  'no anti-aliasing': { 'render.antialias': 'off' },
  'no cages': { 'handCages.show': false, 'pedal.show': false },
  'no note names': { 'names.mode': 'off' },
  'no vignette': { 'highway.vignette': 0 },
  'no effects': { 'effects.enabled': false },
  'pixel ratio 1': { 'render.scaleAuto': false, 'render.scale': 1 },
}

const cell = (
  look: string,
  quality: QualityChoice,
  segment: BenchSegment,
  round = 1,
  probe: string | null = null,
  overrides: BenchCell['overrides'] = {},
): BenchCell => ({ look, quality, segment, probe, overrides, round })

function standard(): BenchCell[] {
  const cells: BenchCell[] = []
  // Levels interleaved and in two rounds: heat and clock drift hit them all alike.
  for (const round of [1, 2]) {
    for (const look of STANDARD_LOOKS) {
      for (const segment of ['normal', 'dense'] as const) {
        for (const quality of QUALITIES) cells.push(cell(look, quality, segment, round))
      }
    }
  }
  for (const segment of OTHER_SEGMENTS) {
    for (const quality of QUALITIES) cells.push(cell(STUDY, quality, segment))
  }
  return cells
}

function probes(): BenchCell[] {
  const all = (name: string, overrides: BenchCell['overrides']) =>
    cell(STUDY, 'high', 'dense', 1, name, { ...EVERYTHING, ...overrides })
  return [
    all('everything', {}),
    ...Object.entries(WITHOUT).map(([name, overrides]) => all(name, overrides)),
    ...FILLS.map((fill) =>
      cell(STUDY, 'high', 'dense', 1, `fill ${fill}`, {
        'noteStyle.headFill': fill,
        'noteStyle.sustainFill': fill,
      }),
    ),
  ]
}

/**
 * The audio clock under load (milestone 11 Phase 4, step 1): Study at Lite, each condition in
 * turn, in two rounds (the drift came and went on the tablet), all of it twice: first with the
 * app muted as in every other suite (a silent stream), then audible at the device's volume.
 * "No frames" runs last in each half, so a frozen page can't carry over into the rest.
 */
function clock(): BenchCell[] {
  const cells: BenchCell[] = []
  for (const audible of [false, true]) {
    const at = (segment: BenchSegment, probe: string | null, round: number): BenchCell => ({
      ...cell(STUDY, 'lite', segment, round, probe),
      seconds: CLOCK_CELL_SEC,
      audible,
    })
    for (const round of [1, 2]) {
      cells.push(
        at('dense', null, round),
        at('dense', CLOCK_PROBES.noVoices, round),
        at('idle', null, round),
        at('dense', CLOCK_PROBES.blocked100, round),
        at('dense', CLOCK_PROBES.blocked200, round),
        at('dense', CLOCK_PROBES.blocked500, round),
      )
    }
    // The controls in turn, each timed (Phase 4): its own length, not CLOCK_CELL_SEC.
    cells.push({ ...cell(STUDY, 'lite', 'controls', 1), audible })
    for (const round of [1, 2]) cells.push(at('dense', CLOCK_PROBES.noFrames, round))
  }
  return cells
}

/**
 * Auto (milestone 11 Phase 3b), after the probe: about 90 s of playing at Auto, Study, each cell
 * its own song as the governor sees it: dense, Canon, a loop, a pause, a crossfade seam, dense
 * again. The governor may step at each safe point; the exit is one change per song at most.
 */
function autoSuite(): BenchCell[] {
  const at = (segment: BenchSegment, seconds?: number): BenchCell => ({
    ...cell(STUDY, 'auto', segment),
    ...(seconds === undefined ? {} : { seconds }),
  })
  return [
    at('dense', AUTO_PLAY_SEC),
    at('normal', AUTO_PLAY_SEC),
    at('loop', 12),
    at('pauseResume'),
    at('crossfade'),
    { ...at('dense', AUTO_PLAY_SEC), round: 2 },
  ]
}

/**
 * The piano's second pass (milestone 14): the dense stretch at High and Lite, each without it,
 * then with it loading again after Play, then loading again while playing throughout (the worst
 * case), in two rounds.
 */
function samples(): BenchCell[] {
  const cells: BenchCell[] = []
  for (const round of [1, 2]) {
    for (const quality of ['high', 'lite'] as const) {
      cells.push(
        cell(STUDY, quality, 'dense', round),
        cell(STUDY, quality, 'dense', round, SECOND_PASS_PROBES.afterPlay),
        cell(STUDY, quality, 'dense', round, SECOND_PASS_PROBES.whilePlaying),
      )
    }
  }
  return cells
}

/** The cells of a suite, in running order. `quality` is the smoke suite's only one. */
export function buildSuite(suite: BenchSuite, quality: QualityLevel): readonly BenchCell[] {
  if (suite === 'smoke') {
    return (['normal', 'dense', 'idle'] as const).map((s) => cell(STUDY, quality, s))
  }
  if (suite === 'standard') return standard()
  if (suite === 'clock') return clock()
  if (suite === 'auto') return autoSuite()
  if (suite === 'samples') return samples()
  if (suite === 'seam') {
    return [1, 2].flatMap((round) =>
      QUALITIES.flatMap((q) => [
        cell(STUDY, q, 'seamAhead', round),
        cell(STUDY, q, 'crossfade', round),
      ]),
    )
  }
  const looks = BUILT_IN_LOOKS.flatMap((look) => QUALITIES.map((q) => cell(look.id, q, 'dense')))
  return [...looks, ...probes(), ...standard()]
}

/** About how long a suite takes, in seconds (slow devices take as long: cells are timed). */
export const suiteSec = (cells: readonly BenchCell[]): number =>
  cells.reduce((sum, c) => sum + cellSec(c), 0)
