import { fileURLToPath } from 'node:url'

import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { BUILT_IN_LOOKS } from '../src/core/looks/BUILT_IN_LOOKS'
import { lookSettings } from '../src/core/looks/lookValues'
import { DEFAULT_SETTINGS } from '../src/core/settings/DEFAULT_SETTINGS'
import { QUALITY_PRESETS } from '../src/core/settings/QUALITY_PRESETS'
import { type Cell, frameWith, openSong, type Settings, writeSheet } from './contactSheet'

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
  await page.getByTestId('song-row').filter({ hasText: title }).first().click()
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
      merge(study(), { render: { quality: 'medium', ...QUALITY_PRESETS.medium } }),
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
  await writeSheet(
    browser,
    `${OUT}/rolling.highway.jpg`,
    'Hand cages on the highway · Study, Medium · By bar (left) and Rolling (right)',
    cells,
    2,
    560,
  )
  expect(cells).toHaveLength(14)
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
