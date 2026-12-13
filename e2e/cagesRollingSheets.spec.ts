import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { BUILT_IN_LOOKS } from '../src/core/looks/BUILT_IN_LOOKS'
import { lookSettings } from '../src/core/looks/lookValues'
import { DEFAULT_SETTINGS } from '../src/core/settings/DEFAULT_SETTINGS'
import { QUALITY_LEVELS } from '../src/core/settings/QUALITY_LEVELS'
import { type Cell, frameWith, openSong, type Settings, writeSheet } from './contactSheet'
import { openSidebarSection, setting } from './support'
import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'

/**
 * Milestone 11.5 review shots (npm run test:visual -- -g "rolling cages sheet"), written to
 * docs/design/m11-5/: By bar and Rolling side by side on the highway, in Study (the look that
 * gets Rolling), for the mockup's passage and the bundled songs' review passages.
 */
const OUT = 'docs/design/m11-5'
const ROLLING_DEMO = fileURLToPath(
  new URL('../test-fixtures/midi/rolling-demo.mid', import.meta.url),
)

const study = (): Settings => {
  const found = BUILT_IN_LOOKS.find((l) => l.id === 'builtin:study')
  if (found === undefined) throw new Error('Study')
  return lookSettings(DEFAULT_SETTINGS, found) as unknown as Settings
}

const merge = (base: Settings, extra: Settings): Settings => {
  const out: Settings = { ...base }
  for (const [section, fields] of Object.entries(extra))
    out[section] = { ...out[section], ...fields }
  return out
}

interface CageInfo {
  readonly style: 'byBar' | 'rolling' | 'none'
}

/** Waits until the cages drawn are the asked style (Rolling's plan comes from a worker). */
const drawn = (style: 'byBar' | 'rolling') => async (page: Page) => {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { pianomeisterCages: () => CageInfo | null }).pianomeisterCages()
            ?.style ?? null,
      ),
    )
    .toBe(style)
}

async function openBundled(page: Page, title: string): Promise<void> {
  await page.goto('./#/library')
  await page
    .getByTestId('song-row')
    .filter({ has: page.getByTestId('song-title').getByText(title, { exact: true }) })
    .click()
  await page.getByTestId('details-play').click()
  await expect(page.getByTestId('hud-title')).toHaveText(title)
}

async function pair(
  page: Page,
  cells: Cell[],
  label: string,
  bar: number,
  tiltDeg = 35,
  cages: Settings[string] = {},
): Promise<void> {
  for (const style of ['byBar', 'rolling'] as const) {
    const settings = merge(
      merge(study(), { render: { quality: 'high', ...QUALITY_LEVELS.high.cost } }),
      { handCages: { ...cages, style }, camera: { tiltDeg } },
    )
    cells.push({
      label: `${label} · ${style === 'byBar' ? 'By bar' : 'Rolling'}`,
      png: await frameWith(page, settings, bar, undefined, 3, {
        query: '&stats=1',
        ready: drawn(style),
      }),
    })
  }
}

test('@visual rolling cages sheet: By bar and Rolling on the highway', async ({
  page,
  browser,
}) => {
  test.setTimeout(900_000)
  const cells: Cell[] = []
  await openSong(page, ROLLING_DEMO, 'Rolling cages demo')
  await pair(page, cells, 'mockup · bar 1', 1)
  await pair(page, cells, 'mockup · bar 1 · 85°', 1, 85)
  await openBundled(page, 'Minuet in G')
  await pair(page, cells, 'Minuet · bar 17', 17)
  await pair(page, cells, 'Minuet · bar 25 · 85°', 25, 85)
  await openBundled(page, 'Canon in D')
  await pair(page, cells, 'Canon · bar 3', 3)
  await pair(page, cells, 'Canon · bar 3 · 85°', 3, 85)
  await pair(page, cells, 'Canon · bar 47', 47)
  // Pedal tails (milestone 11.5): where a hand lets go of a note, its tail is the pedal's.
  await openBundled(page, 'Invention No. 8 in F, BWV 779')
  await pair(page, cells, 'Invention · bar 20 · 85° · pedal tails', 20, 85)
  await writeSheet(
    browser,
    `${OUT}/rolling.highway.jpg`,
    'Hand cages on the highway · Study, Medium · By bar (left) and Rolling (right)',
    cells,
    2,
    560,
  )
  expect(cells).toHaveLength(16)
})

test('@visual rolling cages sheet: detail, a stronger fill and border', async ({
  page,
  browser,
}) => {
  test.setTimeout(600_000)
  const cells: Cell[] = []
  const strong = { fillOpacity: 0.3, borderWidth: 0.08 }
  await openSong(page, ROLLING_DEMO, 'Rolling cages demo')
  await pair(page, cells, 'mockup · bar 1 · 85° · fill 30 %', 1, 85, strong)
  await openBundled(page, 'Minuet in G')
  await pair(page, cells, 'Minuet · bar 25 · 85° · fill 30 %', 25, 85, strong)
  await writeSheet(
    browser,
    `${OUT}/rolling.detail.jpg`,
    'Hand cages · Study, Medium, fill 30 %, border 1.9 mm · By bar (left) and Rolling (right)',
    cells,
    2,
    900,
  )
  expect(cells).toHaveLength(4)
})

/**
 * Review round 6: the passages found live in local files (never committed), Rolling at 35°
 * and 85°, written to test-results/cages-review/ only. Run with LOCAL_MIDI=<folder>:
 * LOCAL_MIDI=... npm run test:visual -- -g "local passages".
 */
const LOCAL_PASSAGES: readonly { file: string; word: string; bars: readonly number[] }[] = [
  { file: 'Little_Irish_Airs_1_Inisheer_TwoHands.mid', word: 'Inisheer', bars: [20, 33] },
  { file: 'Melodia_Africana_III_TwoHands.mid', word: 'Africana', bars: [140, 143] },
]

const LOCAL_OUT = 'test-results/cages-review/local-frames'

/** Uploads a local file and plays it, found by a word of its title (the library may tidy it). */
async function openLocal(page: Page, path: string, word: string): Promise<string> {
  await page.goto('./#/library')
  await page.getByTestId('upload-input').setInputFiles(path)
  await expect(page.getByTestId('upload-summary')).toHaveText('1 added')
  await page.getByTestId('song-row').filter({ hasText: word }).first().click({ timeout: 15_000 })
  await page.getByTestId('details-play').click({ timeout: 15_000 })
  await expect(page.getByTestId('hud-title')).toContainText(word)
  return (await page.getByTestId('hud-title').textContent()) ?? word
}

test('@visual rolling cages sheet: local passages', async ({ page, browser }) => {
  const folder = process.env.LOCAL_MIDI
  // Local files are never in the repo: only run where LOCAL_MIDI names them.
  // eslint-disable-next-line playwright/no-skipped-test
  test.skip(folder === undefined, 'LOCAL_MIDI names the folder of local files')
  test.setTimeout(1_800_000)
  const cells: Cell[] = []
  for (const { file, word, bars } of LOCAL_PASSAGES) {
    const title = await openLocal(page, `${folder}/${file}`, word)
    console.log(`opened: ${title}`)
    for (const bar of bars) {
      for (const tiltDeg of [35, 85]) {
        const settings = merge(
          merge(study(), { render: { quality: 'high', ...QUALITY_LEVELS.high.cost } }),
          { handCages: { style: 'rolling' }, camera: { tiltDeg } },
        )
        const label = `${title} · bar ${bar} · ${tiltDeg}°`
        const png = await frameWith(page, settings, bar, undefined, 3, {
          query: '&stats=1',
          ready: drawn('rolling'),
        })
        cells.push({ label, png })
        // Each frame whole too, for a close look.
        mkdirSync(LOCAL_OUT, { recursive: true })
        writeFileSync(`${LOCAL_OUT}/${word}-${bar}-${tiltDeg}.png`, png)
        // Progress: these frames take a while (each steps bar by bar to its bar).
        console.log(`frame: ${label}`)
      }
    }
  }
  await writeSheet(
    browser,
    'test-results/cages-review/rolling.local.jpg',
    'Rolling cages on the highway · local passages · Study, Medium · 35° and 85°',
    cells,
    2,
    800,
  )
  expect(cells).toHaveLength(LOCAL_PASSAGES.reduce((n, p) => n + 2 * p.bars.length, 0))
})

test('@visual rolling cages settings: the notes under the balance and the minimum width', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await openBundled(page, 'Minuet in G')
  const settings = merge(study(), { handCages: { style: 'rolling', comfortSpan: 6 } })
  await page.evaluate(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({ version: SETTINGS_VERSION, settings }),
  )
  await page.reload()
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await openSidebarSection(page, 'cages')
  await setting(page, 'handCages.minWidth').scrollIntoViewIfNeeded()
  await page.getByTestId('playfield-sidebar').screenshot({ path: `${OUT}/rolling.settings.png` })
})
