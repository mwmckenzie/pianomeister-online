import type { Page } from '@playwright/test'

import type { StoredAnalysis } from '../src/data/StoredAnalysis'
import { expect, test } from './fixtures'
import { asRows, practisedTake } from './practisedTakes'
import { readStore, SONG_IDS } from './support'

/** The practice analysis (milestone 18), from takes made up by rules. No sound. */
const NOW = Date.UTC(2026, 11, 16, 18, 0)
const LOOP = { startBar: 1, endBar: 4 }

/** Writes takes into the app's database as it keeps them, bytes and all. */
async function seedTakes(page: Page, takes: Parameters<typeof asRows>[0]): Promise<void> {
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('pianomeister')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('takes', 'readwrite')
          for (const { hands, input, ...row } of rows) {
            const bytes = { hands: Uint8Array.from(hands), input: Uint8Array.from(input) }
            tx.objectStore('takes').put({ ...row, ...bytes })
          }
          tx.oncomplete = () => {
            open.result.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
      }),
    asRows(takes),
  )
}

async function analyse(page: Page): Promise<void> {
  await page.getByTestId('analyse').click()
  await expect(page.getByTestId('analysis-took')).toBeVisible()
  await expect(page.getByTestId('analyse')).toBeEnabled()
}

test('@analysis the debug page shows the measures of the takes, and keeps them', async ({
  page,
}) => {
  await page.goto('./#/debug')
  await page.getByTestId('fixture-select').selectOption({ label: 'Minuet in G' })
  await expect(page.getByTestId('debug-analysis')).toBeVisible()
  const { loops: _, ...old } = practisedTake({
    id: 'old',
    startedAt: NOW - 1,
    loop: LOOP,
    times: 3,
    play: () => ({ late: 150 }),
  })
  await seedTakes(page, [
    // Bar 3 is late, and one time through in four is hardly played.
    practisedTake({
      id: 'right',
      startedAt: NOW,
      loop: LOOP,
      times: 8,
      tempoPercent: 75,
      play: (note, time) =>
        time % 4 === 3 && note.bar > 1 ? null : { late: note.bar === 3 ? 60 : 10 },
    }),
    practisedTake({
      id: 'both',
      startedAt: NOW + 1000,
      loop: LOOP,
      times: 4,
      practising: 'both',
      play: (note) => ({ late: note.hand === 'left' ? 25 : 0 }),
    }),
    // From before milestone 18: not in the analysis.
    old,
  ])
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await analyse(page)

  await expect(page.getByTestId('analysis-took')).toContainText('2 takes')
  const passage = page.getByTestId('analysis-passage')
  await expect(passage.locator('option')).toHaveText([
    'Bars 1–4, right: 6 kept, 2 below',
    'Bars 1–4, both: 4 kept, 0 below',
  ])
  const bars = page.getByTestId('analysis-bars').locator('tbody tr')
  await expect(bars).toHaveCount(4)
  await expect(bars.nth(0)).toContainText('10.0 ±0.0')
  await expect(bars.nth(2)).toContainText('60.0 ±0.0')
  await expect(page.getByTestId('analysis-loops').locator('tbody tr')).toHaveCount(6)
  await expect(page.getByTestId('analysis-notes').locator('tbody tr')).toHaveCount(18)

  await passage.selectOption({ index: 1 })
  // All, and each hand.
  await expect(bars).toHaveCount(12)
  await expect(page.getByTestId('analysis-all')).toContainText('Left after right, ms25.0')

  // Kept beside the takes: the same again needs no working out, and leaves the rows alone.
  const rows = await readStore<StoredAnalysis>(page, 'analyses')
  expect(rows.map((r) => [r.takeId, r.songId, r.loops.length]).sort()).toEqual([
    ['both', SONG_IDS.minuet, 4],
    ['right', SONG_IDS.minuet, 6],
  ])
  await analyse(page)
  expect(await readStore(page, 'analyses')).toEqual(rows)
  expect(errors).toEqual([])
})
