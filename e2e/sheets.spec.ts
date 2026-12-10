import { expect, test } from './fixtures'

import {
  type Cell,
  type Crop,
  frameWith,
  CLARITY_DEMO,
  FILLS_DEMO,
  LONG_DEMO,
  openSong,
  PEDAL_DEMO,
  type Settings,
  writeSheet,
} from './contactSheet'

/**
 * Milestone 9 round 3 contact sheets (npm run test:visual -- -g sheet): every note fill, the
 * transparency response, stripes on the pedal cage and on notes, and the note-name options —
 * each a grid of the same paused frame (Pedal demo, bar 2, ?animTime=3) at 1280×720.
 */
const OUT = 'test-results/visual/sheets'

const QUALITY = {
  ultra: { quality: 'ultra', bloomResolution: 'full', particleBudget: 4096, shaderDetail: 'high' },
  high: { quality: 'high', bloomResolution: 'half', particleBudget: 2048, shaderDetail: 'medium' },
  balanced: {
    quality: 'balanced',
    bloomResolution: 'quarter',
    particleBudget: 1024,
    shaderDetail: 'low',
  },
  lite: { quality: 'lite', bloomResolution: 'off', particleBudget: 512, shaderDetail: 'minimal' },
  minimal: {
    quality: 'minimal',
    bloomResolution: 'off',
    particleBudget: 256,
    shaderDetail: 'minimal',
  },
} as const

const FILLS = [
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
] as const

/** The notes' part of the frame (with the short look-ahead below), near and far. */
const NEAR: Crop = { x: 360, y: 40, width: 560, height: 540 }
/** A short look-ahead, so notes are long enough to judge a fill. */
const CLOSE = { lookAheadBeats: 3 }

test.use({ viewport: { width: 1280, height: 720 } })

function fillSettings(fill: string, extra: Settings = {}): Settings {
  return {
    highway: CLOSE,
    ...extra,
    noteStyle: { headFill: fill, sustainFill: fill, edgeGlow: false, ...extra.noteStyle },
  }
}

/** Yellow, red, green and purple lanes of the fills demo, near and far. */
const LANES: Crop = { x: 300, y: 120, width: 700, height: 520 }
/** The fills demo's look-ahead: near and far notes in one frame. */
const LANES_AHEAD = { lookAheadBeats: 5 }

test('@visual sheet fills: every fill, 3D heads on/off, quality Off/High', async ({
  page,
  browser,
}) => {
  test.setTimeout(900_000)
  await openSong(page, FILLS_DEMO, 'Fills demo')
  const cells: Cell[] = []
  for (const fill of FILLS) {
    for (const heads3d of [true, false]) {
      for (const quality of ['lite', 'ultra'] as const) {
        const settings = fillSettings(fill, {
          highway: LANES_AHEAD,
          notes: { heads3d },
          render: QUALITY[quality],
        })
        cells.push({
          label: `${fill} · 3D heads ${heads3d ? 'on' : 'off'} · ${quality}`,
          png: await frameWith(page, settings, 2, LANES),
        })
      }
    }
  }
  await writeSheet(
    browser,
    `${OUT}/fills.png`,
    'Fills — Fills demo (yellow D, red C, green G, purple A), edge glow off, quality Off / High',
    cells,
    4,
    400,
  )
  expect(cells.length).toBeGreaterThan(0)
})

test('@visual sheet fallbacks: every fill at High, Balanced, Lite and Minimal', async ({
  page,
  browser,
}) => {
  test.setTimeout(900_000)
  await openSong(page, FILLS_DEMO, 'Fills demo')
  const cells: Cell[] = []
  for (const fill of FILLS) {
    for (const quality of ['high', 'balanced', 'lite', 'minimal'] as const) {
      const settings = fillSettings(fill, { highway: LANES_AHEAD, render: QUALITY[quality] })
      cells.push({
        label: `${fill} · ${quality}`,
        png: await frameWith(page, settings, 2, LANES),
      })
    }
  }
  await writeSheet(
    browser,
    'docs/design/m11-phase3/fallbacks.jpg',
    'Fill fallbacks (milestone 11 Phase 3) — each fill at High (its own), Balanced, Lite and Minimal; edge glow off',
    cells,
    4,
    400,
  )
  expect(cells.length).toBeGreaterThan(0)
})

test('@visual sheet fallbacks close: the five changed fills, High against Lite', async ({
  page,
  browser,
}) => {
  test.setTimeout(600_000)
  await openSong(page, FILLS_DEMO, 'Fills demo')
  const close: Crop = { x: 380, y: 330, width: 360, height: 300 }
  const cells: Cell[] = []
  for (const fill of ['neon', 'smoke', 'crystal', 'bubbles', 'liquid']) {
    for (const quality of ['high', 'lite'] as const) {
      const settings = fillSettings(fill, { highway: LANES_AHEAD, render: QUALITY[quality] })
      cells.push({ label: `${fill} · ${quality}`, png: await frameWith(page, settings, 2, close) })
    }
  }
  await writeSheet(
    browser,
    'docs/design/m11-phase3/fallbacks-close.jpg',
    'Fill fallbacks, close: each changed fill at High (its own) and Lite (its fallback)',
    cells,
    2,
    600,
  )
  expect(cells.length).toBeGreaterThan(0)
})

test('@visual sheet heads: 2 segments (High), 1 segment (Lite), box (Minimal)', async ({
  page,
  browser,
}) => {
  test.setTimeout(600_000)
  await openSong(page, FILLS_DEMO, 'Fills demo')
  const close: Crop = { x: 380, y: 330, width: 360, height: 300 }
  const cells: Cell[] = []
  for (const fill of ['solid', 'gradient']) {
    for (const quality of ['high', 'lite', 'minimal'] as const) {
      const settings = fillSettings(fill, {
        highway: LANES_AHEAD,
        notes: { heads3d: true, headRounded: true },
        render: QUALITY[quality],
      })
      cells.push({ label: `${fill} · ${quality}`, png: await frameWith(page, settings, 2, close) })
    }
  }
  await writeSheet(
    browser,
    'docs/design/m11-phase3/heads.jpg',
    'Heads by level: 2 bevel segments (High), 1 (Lite), a box bevelled in the shader (Minimal)',
    cells,
    3,
    500,
  )
  expect(cells.length).toBeGreaterThan(0)
})

test('@visual sheet fills: transparency 0/25/50/75/90 %', async ({ page, browser }) => {
  test.setTimeout(600_000)
  await openSong(page, PEDAL_DEMO, 'Pedal demo')
  const cells: Cell[] = []
  for (const fill of FILLS) {
    for (const t of [0, 0.25, 0.5, 0.75, 0.9]) {
      const settings = fillSettings(fill, {
        notes: { heads3d: false, sustainCenterTransparency: t, sustainEdgeTransparency: t },
        render: QUALITY.high,
      })
      cells.push({
        label: `${fill} · ${Math.round(t * 100)} %`,
        png: await frameWith(page, settings, 2, NEAR),
      })
    }
  }
  await writeSheet(
    browser,
    `${OUT}/fills-transparency.png`,
    'Transparency (centre = edges), 3D heads off, Medium',
    cells,
    5,
    300,
  )
  expect(cells.length).toBeGreaterThan(0)
})

/** The fills with their own look beyond a colour ramp, compared side by side. */
const COMPARE = ['hotCore', 'outline', 'neon', 'smoke', 'crystal', 'bubbles', 'liquid'] as const

test('@visual sheet fills: Hot core, Outline, Neon, Smoke, Crystal, Bubbles, Liquid', async ({
  page,
  browser,
}) => {
  test.setTimeout(600_000)
  await openSong(page, FILLS_DEMO, 'Fills demo')
  const cells: Cell[] = []
  for (const quality of ['lite', 'ultra'] as const) {
    for (const heads3d of [true, false]) {
      for (const fill of COMPARE) {
        const settings = fillSettings(fill, {
          highway: LANES_AHEAD,
          notes: { heads3d },
          render: QUALITY[quality],
        })
        cells.push({
          label: `${fill} · 3D heads ${heads3d ? 'on' : 'off'} · ${quality}`,
          png: await frameWith(page, settings, 2, LANES),
        })
      }
    }
  }
  await writeSheet(
    browser,
    `${OUT}/fills-compare.png`,
    'Hot core, Outline, Neon, Smoke, Crystal, Bubbles, Liquid — quality Off and High, default transparency',
    cells,
    7,
    400,
  )
  expect(cells.length).toBeGreaterThan(0)
})

test('@visual sheet stripes: pedal cage, 3 widths × 2 angles', async ({ page, browser }) => {
  test.setTimeout(300_000)
  await openSong(page, PEDAL_DEMO, 'Pedal demo')
  const cells: Cell[] = []
  for (const angle of [45, -30]) {
    for (const width of [0.35, 1, 2]) {
      const settings: Settings = {
        pedal: { fill: 'stripes', fillOpacity: 0.6, stripeWidth: width, stripeAngle: angle },
        render: QUALITY.high,
      }
      cells.push({
        label: `pedal stripes · width ${width} · ${angle}°`,
        png: await frameWith(page, settings, 2),
      })
    }
  }
  // Notes never take the cage's tint, even at full cage opacity.
  cells.push({
    label: 'pedal stripes · opacity 100 %',
    png: await frameWith(
      page,
      { pedal: { fill: 'stripes', fillOpacity: 1 }, render: QUALITY.high },
      2,
    ),
  })
  cells.push({
    label: 'pedal solid · opacity 100 %',
    png: await frameWith(
      page,
      { pedal: { fill: 'solid', fillOpacity: 1, fillColor: '#FAC400' }, render: QUALITY.high },
      2,
    ),
  })
  await writeSheet(browser, `${OUT}/stripes-pedal.png`, 'Pedal cage stripes', cells, 3, 420)
  expect(cells.length).toBeGreaterThan(0)
})

/** Stripes on heads only or sustains only, with that use's stripe settings. */
function noteStripes(use: 'head' | 'sustain', extra: Record<string, unknown>): Settings {
  const striped = { headFill: 'solid', sustainFill: 'solid', [`${use}Fill`]: 'stripes' }
  return {
    notes: { heads3d: use === 'sustain' },
    highway: CLOSE,
    noteStyle: {
      ...striped,
      edgeGlow: false,
      ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [`${use}Stripe${k}`, v])),
    },
    render: QUALITY.high,
  }
}

test('@visual sheet stripes: heads and sustains, widths and A/B opacity', async ({
  page,
  browser,
}) => {
  test.setTimeout(300_000)
  await openSong(page, PEDAL_DEMO, 'Pedal demo')
  const cells: Cell[] = []
  for (const use of ['head', 'sustain'] as const) {
    for (const width of [0.15, 0.35, 0.8]) {
      cells.push({
        label: `${use} stripes · width ${width}`,
        png: await frameWith(page, noteStripes(use, { Width: width }), 2, NEAR),
      })
    }
  }
  for (const [a, b] of [
    [1, 1],
    [1, 0],
    [0.5, 0.5],
  ] as const) {
    cells.push({
      label: `sustain stripes · A ${a * 100} % / B ${b * 100} %`,
      png: await frameWith(page, noteStripes('sustain', { AOpacity: a, BOpacity: b }), 2, NEAR),
    })
  }
  await writeSheet(browser, `${OUT}/stripes-notes.png`, 'Note stripes', cells, 3, 420)
  expect(cells.length).toBeGreaterThan(0)
})

/** Where the labels are (the nearer part of the highway and the keys), at 1:1. */
const LABELS: Crop = { x: 300, y: 260, width: 680, height: 460 }

const NAMES_CASES: readonly { readonly label: string; readonly names: Record<string, unknown> }[] =
  [
    { label: 'defaults (facing camera, once per bar, within 60 %)', names: {} },
    { label: 'flat on note', names: { style: 'flat' } },
    { label: 'colour: note', names: { textColor: 'note' } },
    { label: 'colour: white', names: { textColor: 'white' } },
    { label: 'colour: dark', names: { textColor: 'dark' } },
    { label: 'anchor: on head', names: { anchor: 'on' } },
    { label: 'anchor: behind head', names: { anchor: 'behind' } },
    { label: 'avoid overlaps off', names: { avoidOverlaps: false } },
    { label: 'show within 100 %', names: { showWithin: 1 } },
    { label: 'text 18 px, glow subtle', names: { textSize: 18, glow: 'subtle' } },
    { label: 'Both (handover at the keys)', names: { mode: 'both' } },
    { label: 'Both, key labels 16 px', names: { mode: 'both', keySize: 16 } },
    { label: 'show within 40 % (the old default)', names: { showWithin: 0.4 } },
    { label: 'repeated notes: first of a run', names: { repeats: 'first' } },
    { label: 'repeated notes: all', names: { repeats: 'all' } },
  ]

for (const song of [
  { title: 'Pedal demo', file: PEDAL_DEMO, name: 'names-pedal' },
  { title: 'Long demo', file: LONG_DEMO, name: 'names-dense' },
  { title: 'Clarity demo', file: CLARITY_DEMO, name: 'names-stacked' },
] as const) {
  test(`@visual sheet names: ${song.title}`, async ({ page, browser }) => {
    test.setTimeout(300_000)
    await openSong(page, song.file, song.title)
    const cells: Cell[] = []
    for (const c of NAMES_CASES) {
      const settings: Settings = {
        names: { mode: 'notes', ...c.names },
        render: QUALITY.high,
      }
      cells.push({ label: c.label, png: await frameWith(page, settings, 2, LABELS) })
    }
    await writeSheet(
      browser,
      `${OUT}/${song.name}.png`,
      `Note names — ${song.title}, bar 2, Medium`,
      cells,
      3,
      680,
    )
    expect(cells).toHaveLength(NAMES_CASES.length)
  })
}
